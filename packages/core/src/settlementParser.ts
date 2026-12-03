import * as XLSX from 'xlsx';
import type {
  SampleRecord,
  SettlementBatchSummary,
  SettlementColumnMapping,
  SettlementSkuBreakdown,
  SkuCostItem,
} from './types.ts';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function formatCellDate(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 25000 && raw < 80000) {
    // Excel serial date (epoch 1899-12-30; 25569 = 1970-01-01). Use floor(raw) to avoid local tz fractional shift.
    const utcMs = (Math.floor(raw) - 25569) * 86400 * 1000;
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime()) && d.getUTCFullYear() >= 1970) {
      return d.toISOString().slice(0, 10);
    }
  }
  const str = String(raw).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const parsedDate = new Date(str);
  if (!Number.isNaN(parsedDate.getTime()) && parsedDate.getUTCFullYear() >= 2000) {
    return parsedDate.toISOString().slice(0, 10);
  }
  return '';
}

export function parseCurrencyNumber(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  if (raw == null) return 0;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '--' || str.toLowerCase() === 'n/a') return 0;
  // Support accounting negative format: ($12.34)
  let negative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    negative = true;
    str = str.slice(1, -1);
  }
  const cleaned = str.replace(/[^0-9.-]/g, '');
  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -Math.abs(parsed) : parsed;
}

const HEADER_CANDIDATES: Record<keyof SettlementColumnMapping, string[]> = {
  orderId: ['order adjustment id', 'order id', 'related order id', 'statement id', 'transaction id'],
  skuId: ['seller sku', 'sku id', 'sku', 'product sku'],
  productName: ['product name', 'item name', 'sku name', 'product title'],
  quantity: ['quantity', 'qty', 'items sold', 'unit count'],
  type: ['type', 'transaction type', 'order type', 'event type'],
  grossSales: [
    'subtotal after seller discounts',
    'gross sales',
    'subtotal before discounts',
    'total revenue',
    'item price',
    'net sales',
  ],
  refunds: [
    'refund subtotal after seller discounts',
    'refund subtotal',
    'customer refund',
    'refund amount',
    'refunds',
  ],
  referralFee: [
    'referral fee',
    'tiktok shop commission fee',
    'platform commission',
    'commission fee',
    'marketplace fee',
  ],
  affiliateCommission: [
    'affiliate commission',
    'creator commission',
    'affiliate partner commission',
    'affiliate shop ads commission',
    'commission amount',
  ],
  shippingFee: [
    'tiktok shop shipping fee',
    'shipping fee',
    'fbt fulfillment fee',
    'actual shipping fee',
    'shipping cost',
    'fulfillment fee',
  ],
  shippingSubsidy: [
    'tiktok shop shipping incentive',
    'shipping subsidy',
    'shipping relief',
    'shipping fee subsidy',
    'platform shipping discount',
  ],
  buyerShipping: ['customer shipping fee', 'buyer shipping fee', 'shipping paid by buyer'],
  refundAdminFee: ['refund administration fee', 'refund admin fee', 'return handling fee'],
  otherAdjustments: [
    'other adjustments',
    'adjustment amount',
    'adjustments',
    'fbt storage fee',
    'platform discount adjustment',
  ],
  netSettlement: [
    'total settlement amount',
    'settlement amount',
    'net payout',
    'total payout',
    'net settlement',
  ],
  orderDate: ['order created time', 'statement date', 'settlement date', 'created time', 'date'],
};

export function autoDetectSettlementMapping(headers: string[]): SettlementColumnMapping {
  const normalized = headers.map((raw) => ({ raw, norm: normalizeHeader(raw) }));
  const mapping: SettlementColumnMapping = {};

  (Object.keys(HEADER_CANDIDATES) as Array<keyof SettlementColumnMapping>).forEach((field) => {
    const candidates = HEADER_CANDIDATES[field];
    // Exact normalized match first
    for (const cand of candidates) {
      const exact = normalized.find((h) => h.norm === cand);
      if (exact) {
        mapping[field] = exact.raw;
        return;
      }
    }
    // Substring fallback
    for (const cand of candidates) {
      const partial = normalized.find((h) => h.norm.includes(cand));
      if (partial) {
        mapping[field] = partial.raw;
        return;
      }
    }
  });

  return mapping;
}

export interface ParsedWorkbookSheet {
  sheetName: string;
  headers: string[];
  rows: Record<string, unknown>[];
}

/**
 * Reads an ArrayBuffer (XLSX/XLS) or UTF-8 CSV string and selects the most relevant TikTok Settlement sheet
 * (prioritizing 'Order details' / 'Orders' / largest tabular sheet).
 */
export function readSettlementData(
  input: ArrayBuffer | Uint8Array | string,
): ParsedWorkbookSheet {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });

  if (!wb.SheetNames.length) {
    throw new Error('Uploaded file contains no worksheets.');
  }

  // TikTok Seller Center Excel exports often have 'Reports' / 'Summary' first and 'Order details' second
  const preferredSheetName =
    wb.SheetNames.find((name) => /order\s*detail|transaction|statement\s*detail/i.test(name)) ??
    wb.SheetNames.reduce((best, curr) => {
      const bestRows = XLSX.utils.sheet_to_json(wb.Sheets[best], { defval: '' }).length;
      const currRows = XLSX.utils.sheet_to_json(wb.Sheets[curr], { defval: '' }).length;
      return currRows > bestRows ? curr : best;
    }, wb.SheetNames[0]);

  const sheet = wb.Sheets[preferredSheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  // Locate header row (some TikTok exports put 1-3 title rows above the actual column header row)
  let headerRowIdx = 0;
  let bestMatchScore = -1;
  const maxScan = Math.min(10, rawMatrix.length);
  for (let i = 0; i < maxScan; i++) {
    const rowCells = (rawMatrix[i] ?? []).map((c) => String(c ?? '').trim()).filter(Boolean);
    if (rowCells.length < 3) continue;
    const detected = autoDetectSettlementMapping(rowCells);
    const score = Object.keys(detected).length;
    if (score > bestMatchScore) {
      bestMatchScore = score;
      headerRowIdx = i;
    }
  }

  const headerRow = (rawMatrix[headerRowIdx] ?? []).map((cell, idx) => {
    const trimmed = String(cell ?? '').trim();
    return trimmed || `Column_${idx + 1}`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
    const rawRow = rawMatrix[r];
    if (!rawRow || rawRow.every((v) => String(v ?? '').trim() === '')) continue;
    const obj: Record<string, unknown> = {};
    headerRow.forEach((h, cIdx) => {
      obj[h] = rawRow[cIdx] ?? '';
    });
    rows.push(obj);
  }

  return {
    sheetName: preferredSheetName,
    headers: headerRow,
    rows,
  };
}

export interface AnalyzeSettlementOptions {
  fileName: string;
  skus: SkuCostItem[];
  samples?: SampleRecord[];
  gmvMaxAdSpend?: number;
  customMapping?: SettlementColumnMapping;
}

/**
 * Reconciles a parsed TikTok Shop Settlement workbook/CSV against SKU COGS, GMV Max ad spend,
 * and CRM free sample costs to surface True Net Profit & Bleeding SKUs.
 */
export function analyzeSettlementWorkbook(
  input: ArrayBuffer | Uint8Array | string,
  options: AnalyzeSettlementOptions,
): SettlementBatchSummary {
  const parsed = readSettlementData(input);
  const autoMap = autoDetectSettlementMapping(parsed.headers);
  const mapping: SettlementColumnMapping = { ...autoMap, ...(options.customMapping ?? {}) };

  const skuLookup = new Map<string, SkuCostItem>();
  for (const sku of options.skus) {
    skuLookup.set(sku.skuId.trim().toLowerCase(), sku);
    skuLookup.set(sku.productName.trim().toLowerCase(), sku);
  }

  // Group sample costs by SKU ID (only shipped/delivered/posted/ghosted samples count as cash spent)
  const sampleSpendBySku = new Map<string, number>();
  let totalSampleWriteOff = 0;
  for (const s of options.samples ?? []) {
    if (s.stage === 'pending' || s.stage === 'approved' || s.stage === 'rejected') continue;
    const outlay = s.quantity * s.sampleUnitCogs + s.sampleShippingCost + s.flatFeePaid;
    totalSampleWriteOff += outlay;
    const key = s.skuId.trim().toLowerCase();
    sampleSpendBySku.set(key, (sampleSpendBySku.get(key) ?? 0) + outlay);
  }

  const skuBuckets = new Map<
    string,
    {
      skuId: string;
      productName: string;
      unitsSold: number;
      unitsRefunded: number;
      grossSales: number;
      refundsTotal: number;
      platformReferralFees: number;
      affiliateCommissions: number;
      shippingNet: number;
      refundAdminFees: number;
      otherAdjustments: number;
      netSettlement: number;
    }
  >();

  let orderCount = 0;
  let refundOrderCount = 0;
  let skippedSummaryRowsCount = 0;
  let grossSales = 0;
  let refundsTotal = 0;
  let platformReferralFeesSigned = 0;
  let affiliateCommissionsSigned = 0;
  let shippingNet = 0;
  let refundAdminFeesSigned = 0;
  let otherAdjustments = 0;
  let netSettlementPayout = 0;

  let minDate = '';
  let maxDate = '';

  const summaryRowPattern = /^(grand\s*)?(sub)?total\b|^summary\b|^all\s+orders\b|^合计|^总计/i;

  for (const row of parsed.rows) {
    const orderIdRaw = mapping.orderId ? String(row[mapping.orderId] ?? '').trim() : '';
    const typeValRaw = mapping.type ? String(row[mapping.type] ?? '').trim() : '';
    const skuRaw = mapping.skuId ? String(row[mapping.skuId] ?? '').trim() : '';
    const nameRaw = mapping.productName ? String(row[mapping.productName] ?? '').trim() : '';

    // Skip Excel/CSV footer total/summary rows to guarantee zero double-counting
    const firstNonEmptyCell =
      Object.values(row)
        .map((v) => String(v ?? '').trim())
        .find((s) => s.length > 0) ?? '';
    const isFooterSummary =
      summaryRowPattern.test(orderIdRaw) ||
      summaryRowPattern.test(typeValRaw) ||
      summaryRowPattern.test(skuRaw) ||
      summaryRowPattern.test(nameRaw) ||
      (!orderIdRaw && !skuRaw && summaryRowPattern.test(firstNonEmptyCell));

    if (isFooterSummary) {
      skippedSummaryRowsCount += 1;
      continue;
    }

    const typeVal = typeValRaw.toLowerCase();
    const qtyRaw = mapping.quantity ? Math.abs(parseCurrencyNumber(row[mapping.quantity])) : 1;
    const qty = qtyRaw > 0 ? qtyRaw : 1;

    const rowSales = mapping.grossSales ? parseCurrencyNumber(row[mapping.grossSales]) : 0;
    const rowRefund = mapping.refunds ? parseCurrencyNumber(row[mapping.refunds]) : 0;
    const rowReferral = mapping.referralFee ? parseCurrencyNumber(row[mapping.referralFee]) : 0;
    const rowAffiliate = mapping.affiliateCommission
      ? parseCurrencyNumber(row[mapping.affiliateCommission])
      : 0;
    const rowShipFee = mapping.shippingFee ? parseCurrencyNumber(row[mapping.shippingFee]) : 0;
    const rowShipSub = mapping.shippingSubsidy
      ? parseCurrencyNumber(row[mapping.shippingSubsidy])
      : 0;
    const rowBuyerShip = mapping.buyerShipping
      ? parseCurrencyNumber(row[mapping.buyerShipping])
      : 0;
    const rowRefundAdmin = mapping.refundAdminFee
      ? parseCurrencyNumber(row[mapping.refundAdminFee])
      : 0;
    const rowOther = mapping.otherAdjustments
      ? parseCurrencyNumber(row[mapping.otherAdjustments])
      : 0;

    // Infer refund rows cleanly from either explicit Type column or negative refund/sales column
    const isRefund =
      typeVal.includes('refund') ||
      typeVal.includes('return') ||
      (rowRefund !== 0 && rowSales === 0) ||
      rowSales < 0;

    const normalizedSales = isRefund ? 0 : Math.max(0, rowSales);
    const normalizedRefundMag = isRefund
      ? Math.abs(rowRefund !== 0 ? rowRefund : rowSales)
      : Math.abs(rowRefund);

    const rowShipNet = rowShipFee + rowShipSub + rowBuyerShip;

    const rowNetSettlement =
      mapping.netSettlement && String(row[mapping.netSettlement] ?? '').trim() !== ''
        ? parseCurrencyNumber(row[mapping.netSettlement])
        : normalizedSales -
          normalizedRefundMag +
          rowReferral +
          rowAffiliate +
          rowShipNet +
          rowRefundAdmin +
          rowOther;

    if (isRefund) {
      refundOrderCount += 1;
    } else if (normalizedSales > 0 || rowNetSettlement !== 0) {
      orderCount += 1;
    }

    grossSales += normalizedSales;
    refundsTotal += normalizedRefundMag;
    platformReferralFeesSigned += rowReferral;
    affiliateCommissionsSigned += rowAffiliate;
    shippingNet += rowShipNet;
    refundAdminFeesSigned += rowRefundAdmin;
    otherAdjustments += rowOther;
    netSettlementPayout += rowNetSettlement;

    if (mapping.orderDate) {
      const dateStr = formatCellDate(row[mapping.orderDate]);
      if (dateStr) {
        if (!minDate || dateStr < minDate) minDate = dateStr;
        if (!maxDate || dateStr > maxDate) maxDate = dateStr;
      }
    }

    const bucketSkuId = skuRaw || nameRaw || 'UNMAPPED-SKU';
    const bucketKey = bucketSkuId.toLowerCase();
    const existing = skuBuckets.get(bucketKey) ?? {
      skuId: bucketSkuId,
      productName: nameRaw || bucketSkuId,
      unitsSold: 0,
      unitsRefunded: 0,
      grossSales: 0,
      refundsTotal: 0,
      platformReferralFees: 0,
      affiliateCommissions: 0,
      shippingNet: 0,
      refundAdminFees: 0,
      otherAdjustments: 0,
      netSettlement: 0,
    };

    if (isRefund) {
      existing.unitsRefunded += qty;
    } else if (normalizedSales > 0) {
      existing.unitsSold += qty;
    }
    existing.grossSales += normalizedSales;
    existing.refundsTotal += normalizedRefundMag;
    existing.platformReferralFees += rowReferral;
    existing.affiliateCommissions += rowAffiliate;
    existing.shippingNet += rowShipNet;
    existing.refundAdminFees += rowRefundAdmin;
    existing.otherAdjustments += rowOther;
    existing.netSettlement += rowNetSettlement;
    if (nameRaw && existing.productName === existing.skuId) {
      existing.productName = nameRaw;
    }

    skuBuckets.set(bucketKey, existing);
  }

  const gmvMaxAdSpend = Math.max(0, options.gmvMaxAdSpend ?? 0);
  const totalGrossForAllocation = Math.max(0.01, grossSales);

  let totalCogs = 0;
  let missingCogsSkuCount = 0;
  let bleedingSkuCount = 0;
  const allocatedSampleKeys = new Set<string>();

  const skuBreakdown: SettlementSkuBreakdown[] = Array.from(skuBuckets.values()).map((b) => {
    const matchedSku =
      skuLookup.get(b.skuId.toLowerCase()) ?? skuLookup.get(b.productName.toLowerCase());
    const missingCogs = !matchedSku;
    if (missingCogs) missingCogsSkuCount += 1;

    // Net shipped units whose COGS is consumed (we assume 35% of refunded units are unsellable write-offs)
    const effectiveCogsUnits = Math.max(0, b.unitsSold - b.unitsRefunded * 0.65);
    const unitCost = matchedSku ? matchedSku.cogs + matchedSku.packagingCost : 0;
    const cogsTotal = effectiveCogsUnits * unitCost;
    totalCogs += cogsTotal;

    const sampleKey = b.skuId.toLowerCase();
    const sampleCostAllocated = sampleSpendBySku.get(sampleKey) ?? 0;
    allocatedSampleKeys.add(sampleKey);

    const adSpendAllocated = (b.grossSales / totalGrossForAllocation) * gmvMaxAdSpend;
    const trueNetProfit = b.netSettlement - cogsTotal - sampleCostAllocated - adSpendAllocated;
    const trueNetMarginPct = b.grossSales > 0 ? (trueNetProfit / b.grossSales) * 100 : 0;
    const returnRatePct = b.unitsSold > 0 ? (b.unitsRefunded / b.unitsSold) * 100 : 0;
    const isBleeding = trueNetProfit < 0 && b.grossSales > 0;
    if (isBleeding) bleedingSkuCount += 1;

    // Fees in TikTok settlements are typically negative deductions; convert net fees to positive magnitude
    const refFeeMag = Math.max(0, -b.platformReferralFees);
    const affFeeMag = Math.max(0, -b.affiliateCommissions);
    const refAdminMag = Math.max(0, -b.refundAdminFees);

    return {
      skuId: b.skuId,
      productName: matchedSku?.productName || b.productName,
      unitsSold: b.unitsSold,
      unitsRefunded: b.unitsRefunded,
      returnRatePct: round2(returnRatePct),
      grossSales: round2(b.grossSales),
      refundsTotal: round2(b.refundsTotal),
      platformReferralFees: round2(refFeeMag),
      affiliateCommissions: round2(affFeeMag),
      shippingNet: round2(b.shippingNet),
      refundAdminFees: round2(refAdminMag),
      otherAdjustments: round2(b.otherAdjustments),
      netSettlement: round2(b.netSettlement),
      cogsTotal: round2(cogsTotal),
      sampleCostAllocated: round2(sampleCostAllocated),
      adSpendAllocated: round2(adSpendAllocated),
      trueNetProfit: round2(trueNetProfit),
      trueNetMarginPct: round2(trueNetMarginPct),
      missingCogs,
      isBleeding,
    };
  });

  // Sort bleeding / highest GMV first so problems jump out immediately
  skuBreakdown.sort((a, b) => b.grossSales - a.grossSales);

  const trueNetProfit = netSettlementPayout - totalCogs - gmvMaxAdSpend - totalSampleWriteOff;
  const trueNetMarginPct = grossSales > 0 ? (trueNetProfit / grossSales) * 100 : 0;
  const needsMappingReview =
    (!mapping.grossSales && !mapping.netSettlement) ||
    (parsed.rows.length > skippedSummaryRowsCount &&
      orderCount === 0 &&
      refundOrderCount === 0);

  return {
    id: `settle-${Date.now()}`,
    fileName: options.fileName,
    sheetName: parsed.sheetName,
    periodStart: minDate || 'N/A',
    periodEnd: maxDate || 'N/A',
    uploadedAt: new Date().toISOString(),
    rowCount: parsed.rows.length,
    skippedSummaryRowsCount,
    needsMappingReview,
    orderCount,
    refundOrderCount,
    grossSales: round2(grossSales),
    refundsTotal: round2(refundsTotal),
    platformReferralFees: round2(Math.max(0, -platformReferralFeesSigned)),
    affiliateCommissions: round2(Math.max(0, -affiliateCommissionsSigned)),
    shippingNet: round2(shippingNet),
    refundAdminFees: round2(Math.max(0, -refundAdminFeesSigned)),
    otherAdjustments: round2(otherAdjustments),
    netSettlementPayout: round2(netSettlementPayout),
    totalCogs: round2(totalCogs),
    gmvMaxAdSpend: round2(gmvMaxAdSpend),
    sampleWriteOffCost: round2(totalSampleWriteOff),
    trueNetProfit: round2(trueNetProfit),
    trueNetMarginPct: round2(trueNetMarginPct),
    missingCogsSkuCount,
    bleedingSkuCount,
    detectedHeaders: parsed.headers,
    mappingUsed: mapping,
    skuBreakdown,
  };
}
