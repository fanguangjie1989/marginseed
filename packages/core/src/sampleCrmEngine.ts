import * as XLSX from 'xlsx';
import { calculateUnitProfit } from './profitEngine.ts';
import { parseCurrencyNumber } from './settlementParser.ts';
import type {
  AffiliateOrdersImportResult,
  CreatorRoiMetrics,
  SampleApprovalEvaluation,
  SampleCountdownInfo,
  SampleRadarSummary,
  SampleRecord,
  SampleStage,
  ShopProfile,
  SkuCostItem,
} from './types.ts';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const MS_PER_DAY = 86400 * 1000;

/**
 * Evaluates whether approving a creator's free sample request makes unit-economic & anti-ghosting sense.
 */
export function evaluateSampleApproval(
  sample: SampleRecord,
  shop: ShopProfile,
  sku?: SkuCostItem,
): SampleApprovalEvaluation {
  const totalSampleOutlay = round2(
    sample.quantity * sample.sampleUnitCogs + sample.sampleShippingCost + sample.flatFeePaid,
  );

  // Estimate per-unit net profit on an affiliate order for this SKU
  const calc = calculateUnitProfit({
    region: shop.region,
    currency: shop.currency,
    retailPrice: sku?.retailPrice ?? Math.max(sample.sampleUnitCogs * 4, 24.99),
    sellerDiscount: 0,
    platformSubsidy: 0,
    buyerPaidShipping: 0,
    cogs: sku?.cogs ?? sample.sampleUnitCogs,
    packagingCost: sku?.packagingCost ?? 0.75,
    fulfillmentCost: sku?.fulfillmentCost ?? shop.defaultSampleShipCost,
    referralFeePct: sku?.referralFeePctOverride ?? shop.defaultReferralFeePct,
    transactionFeePct: 0,
    affiliateCommissionPct: sample.commissionRatePct,
    affiliateOrderSharePct: 100,
    returnRatePct: shop.defaultReturnRatePct,
    returnShippingLoss: shop.defaultReturnShipCost,
    unsellableReturnPct: shop.defaultUnsellablePct,
    sampleCostPerUnit: 0,
    gmvMaxAdSpendPct: 0,
    targetNetMarginPct: shop.targetNetMarginPct,
  });

  const unitNet = calc.preAdNetProfitAffiliate;
  const breakEvenUnits = unitNet > 0.05 ? Math.ceil(totalSampleOutlay / unitNet) : null;

  let score = 60;
  const reasons: string[] = [];

  if (sample.isBlacklisted) {
    score -= 80;
    reasons.push('Creator is on your shop Blacklist.');
  }
  if (sample.isRepeatRequest) {
    score -= 30;
    reasons.push('Repeat sample request flagged for this creator/SKU.');
  }

  if (sample.samplePostRatePct != null) {
    if (sample.samplePostRatePct >= 75) {
      score += 25;
      reasons.push(`Strong Sample Post Rate (${sample.samplePostRatePct}% SPR).`);
    } else if (sample.samplePostRatePct >= 50) {
      score += 5;
      reasons.push(`Moderate Sample Post Rate (${sample.samplePostRatePct}% SPR).`);
    } else if (sample.samplePostRatePct < 35) {
      score -= 35;
      reasons.push(`High Ghost Risk: low SPR (${sample.samplePostRatePct}%).`);
    }
  } else {
    reasons.push('No SPR history provided — verify creator profile before shipping.');
  }

  if (sample.l30dGmv != null) {
    if (sample.l30dGmv >= 5000) {
      score += 20;
      reasons.push(`Proven converter ($${sample.l30dGmv.toLocaleString()} L30D GMV).`);
    } else if (sample.l30dGmv >= 1000) {
      score += 8;
    } else if (sample.l30dGmv < 300) {
      score -= 15;
      reasons.push(`Low recent sales velocity ($${sample.l30dGmv} L30D GMV).`);
    }
  }

  if (breakEvenUnits === null) {
    score -= 40;
    reasons.push(
      `SKU loses money at ${sample.commissionRatePct}% commission before even counting sample cost!`,
    );
  } else if (breakEvenUnits >= 8) {
    score -= 15;
    reasons.push(`Expensive sample payback: needs ${breakEvenUnits} sold units just to break even.`);
  } else {
    reasons.push(`Fast payback: breaks even after just ${breakEvenUnits} unit(s) sold.`);
  }

  let grade: SampleApprovalEvaluation['grade'] = 'B';
  let verdict: SampleApprovalEvaluation['verdict'] = 'Review Carefully';
  if (score >= 75 && !sample.isBlacklisted && breakEvenUnits !== null) {
    grade = 'A';
    verdict = 'Approve';
  } else if (score < 45 || sample.isBlacklisted || breakEvenUnits === null) {
    grade = 'C';
    verdict = 'Reject / High Ghost Risk';
  }

  return {
    totalSampleOutlay,
    unitNetProfitAfterAffiliate: unitNet,
    breakEvenUnits,
    grade,
    verdict,
    reasons,
  };
}

/**
 * Computes TikTok Shop's official 14-day (or 21-day with +7d extension) content compliance window.
 */
export function getSampleCountdown(
  sample: SampleRecord,
  nowMs: number = Date.now(),
): SampleCountdownInfo {
  if (sample.stage === 'posted') {
    return {
      isActiveClock: false,
      deadlineDate: null,
      daysSinceDelivery: null,
      daysRemaining: null,
      urgency: 'completed',
      recommendedAction: 'Content posted! Track true net profit & ask for Spark Ad code.',
    };
  }

  if (sample.stage === 'ghosted') {
    return {
      isActiveClock: false,
      deadlineDate: null,
      daysSinceDelivery: sample.deliveredAt
        ? Math.floor((nowMs - new Date(sample.deliveredAt).getTime()) / MS_PER_DAY)
        : null,
      daysRemaining: 0,
      urgency: 'overdue',
      recommendedAction: 'Marked ghosted. Add to Blacklist to block repeat requests.',
    };
  }

  if (sample.stage !== 'delivered' || !sample.deliveredAt) {
    return {
      isActiveClock: false,
      deadlineDate: null,
      daysSinceDelivery: null,
      daysRemaining: null,
      urgency: 'none',
      recommendedAction:
        sample.stage === 'pending'
          ? 'Check Go/No-Go margin score before approving.'
          : sample.stage === 'shipped'
            ? 'Mark Delivered once tracking arrives to start 14-day clock.'
            : 'Update stage as sample progresses.',
    };
  }

  const deliveredMs = new Date(sample.deliveredAt).getTime();
  const windowDays = sample.extensionGranted ? 21 : 14;
  const deadlineMs = deliveredMs + windowDays * MS_PER_DAY;
  const daysSinceDelivery = Math.max(0, Math.floor((nowMs - deliveredMs) / MS_PER_DAY));
  const daysRemaining = Math.ceil((deadlineMs - nowMs) / MS_PER_DAY);
  const deadlineDate = new Date(deadlineMs).toISOString().slice(0, 10);

  if (daysRemaining <= 0) {
    return {
      isActiveClock: true,
      deadlineDate,
      daysSinceDelivery,
      daysRemaining,
      urgency: 'overdue',
      recommendedAction: `Overdue by ${Math.abs(daysRemaining)}d! Send final SPR warning or mark Ghosted.`,
    };
  }

  if (daysRemaining <= 3) {
    return {
      isActiveClock: true,
      deadlineDate,
      daysSinceDelivery,
      daysRemaining,
      urgency: 'due_soon',
      recommendedAction: `Only ${daysRemaining}d left before TikTok 14-day SPR penalty! Send urgent nudge now.`,
    };
  }

  return {
    isActiveClock: true,
    deadlineDate,
    daysSinceDelivery,
    daysRemaining,
    urgency: 'warmup',
    recommendedAction:
      daysSinceDelivery <= 2
        ? 'Send friendly Day-1 unboxing check-in.'
        : 'Send Day-7 soft nudge with 3 winning video hooks.',
  };
}

/**
 * Computes True Sample-Adjusted Net Profit per Creator (not vanity GMV!).
 */
export function computeCreatorRoi(
  sample: SampleRecord,
  shop: ShopProfile,
  sku?: SkuCostItem,
): CreatorRoiMetrics {
  const totalInvestment = round2(
    sample.quantity * sample.sampleUnitCogs + sample.sampleShippingCost + sample.flatFeePaid,
  );

  const inferredUnitPrice =
    sample.attributedUnits > 0 && sample.attributedGmv > 0
      ? sample.attributedGmv / sample.attributedUnits
      : sku?.retailPrice ?? 29.99;

  const unitCalc = calculateUnitProfit({
    region: shop.region,
    currency: shop.currency,
    retailPrice: inferredUnitPrice,
    sellerDiscount: 0,
    platformSubsidy: 0,
    buyerPaidShipping: 0,
    cogs: sku?.cogs ?? sample.sampleUnitCogs,
    packagingCost: sku?.packagingCost ?? 0.75,
    fulfillmentCost: sku?.fulfillmentCost ?? shop.defaultSampleShipCost,
    referralFeePct: sku?.referralFeePctOverride ?? shop.defaultReferralFeePct,
    transactionFeePct: 0,
    affiliateCommissionPct: sample.commissionRatePct,
    affiliateOrderSharePct: 100,
    returnRatePct: shop.defaultReturnRatePct,
    returnShippingLoss: shop.defaultReturnShipCost,
    unsellableReturnPct: shop.defaultUnsellablePct,
    sampleCostPerUnit: 0,
    gmvMaxAdSpendPct: 0,
    targetNetMarginPct: shop.targetNetMarginPct,
  });

  const estimatedOrderContributionProfit = round2(
    sample.attributedUnits * unitCalc.preAdNetProfitAffiliate,
  );
  const trueNetProfit = round2(estimatedOrderContributionProfit - totalInvestment);
  const roiMultiple = totalInvestment > 0 ? round2(trueNetProfit / totalInvestment) : null;

  let tier: CreatorRoiMetrics['tier'] = 'in_progress';
  if (sample.stage === 'ghosted') {
    tier = 'sample_leech';
  } else if (sample.stage === 'posted') {
    if (trueNetProfit >= totalInvestment * 1.5 && trueNetProfit > 15) {
      tier = 'cash_cow';
    } else if (trueNetProfit >= 0) {
      tier = 'break_even';
    } else {
      tier = 'sample_leech';
    }
  }

  return {
    sampleId: sample.id,
    creatorHandle: sample.creatorHandle,
    totalInvestment,
    attributedGmv: round2(sample.attributedGmv),
    attributedUnits: sample.attributedUnits,
    estimatedOrderContributionProfit,
    trueNetProfit,
    roiMultiple,
    tier,
  };
}

export function summarizeSampleRadar(
  samples: SampleRecord[],
  shop: ShopProfile,
  skus: SkuCostItem[],
  nowMs: number = Date.now(),
): SampleRadarSummary {
  const skuMap = new Map(skus.map((s) => [s.skuId.toLowerCase(), s]));

  let pendingCount = 0;
  let inTransitCount = 0;
  let activeCountdownCount = 0;
  let warmupCount = 0;
  let dueSoonCount = 0;
  let overdueCount = 0;
  let postedCount = 0;
  let ghostedCount = 0;
  let totalSampleSpend = 0;
  let atRiskSampleCash = 0;
  let totalAttributedGmv = 0;
  let totalTrueCreatorNetProfit = 0;

  for (const s of samples) {
    const outlay = s.quantity * s.sampleUnitCogs + s.sampleShippingCost + s.flatFeePaid;
    const isSpent = !['pending', 'approved', 'rejected'].includes(s.stage);
    if (isSpent) totalSampleSpend += outlay;

    if (s.stage === 'pending') pendingCount += 1;
    if (s.stage === 'approved' || s.stage === 'shipped') inTransitCount += 1;
    if (s.stage === 'posted') postedCount += 1;
    if (s.stage === 'ghosted') {
      ghostedCount += 1;
      atRiskSampleCash += outlay;
    }

    const clock = getSampleCountdown(s, nowMs);
    if (s.stage === 'delivered') {
      activeCountdownCount += 1;
      if (clock.urgency === 'warmup') warmupCount += 1;
      if (clock.urgency === 'due_soon') {
        dueSoonCount += 1;
        atRiskSampleCash += outlay;
      }
      if (clock.urgency === 'overdue') {
        overdueCount += 1;
        atRiskSampleCash += outlay;
      }
    }

    const roi = computeCreatorRoi(s, shop, skuMap.get(s.skuId.toLowerCase()));
    totalAttributedGmv += roi.attributedGmv;
    if (isSpent) {
      totalTrueCreatorNetProfit += roi.trueNetProfit;
    }
  }

  const denominator = activeCountdownCount + postedCount + ghostedCount;
  const postRatePct = denominator > 0 ? round2((postedCount / denominator) * 100) : 0;

  return {
    totalSamples: samples.length,
    pendingCount,
    inTransitCount,
    activeCountdownCount,
    warmupCount,
    dueSoonCount,
    overdueCount,
    postedCount,
    ghostedCount,
    postRatePct,
    totalSampleSpend: round2(totalSampleSpend),
    atRiskSampleCash: round2(atRiskSampleCash),
    totalAttributedGmv: round2(totalAttributedGmv),
    totalTrueCreatorNetProfit: round2(totalTrueCreatorNetProfit),
  };
}

function mapRawStatusToStage(raw: string): SampleStage {
  const s = raw.toLowerCase().trim();
  if (s.includes('complete') || s.includes('posted') || s.includes('fulfilled')) return 'posted';
  if (s.includes('deliver')) return 'delivered';
  if (s.includes('ship') || s.includes('transit')) return 'shipped';
  if (s.includes('approv') || s.includes('ready')) return 'approved';
  if (s.includes('reject') || s.includes('cancel') || s.includes('declin')) return 'rejected';
  if (s.includes('ghost') || s.includes('expir') || s.includes('overdu')) return 'ghosted';
  return 'pending';
}

function findColumnKey(row: Record<string, unknown>, patterns: RegExp[]): string | undefined {
  const keys = Object.keys(row);
  for (const pat of patterns) {
    const found = keys.find((k) => pat.test(k));
    if (found) return found;
  }
  return undefined;
}

/**
 * Parses TikTok Seller Center 'Affiliate CRM > Sample Requests > Export CSV / XLSX'
 * and merges records cleanly with existing samples (deduplicating by Request ID or Handle+SKU).
 */
export function importSampleRequestsFile(
  input: ArrayBuffer | Uint8Array | string,
  existing: SampleRecord[],
  skus: SkuCostItem[],
  shop: ShopProfile,
): { merged: SampleRecord[]; addedCount: number; updatedCount: number } {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });

  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rows.length) {
    return { merged: existing, addedCount: 0, updatedCount: 0 };
  }

  const skuById = new Map(skus.map((s) => [s.skuId.toLowerCase(), s]));
  const skuByName = new Map(skus.map((s) => [s.productName.toLowerCase(), s]));
  const blacklistedHandles = new Set(
    existing.filter((e) => e.isBlacklisted).map((e) => e.creatorHandle.toLowerCase()),
  );

  const byKey = new Map<string, SampleRecord>();
  for (const rec of existing) {
    const k = rec.requestId
      ? `req:${rec.requestId.toLowerCase()}`
      : `hs:${rec.creatorHandle.toLowerCase()}|${rec.skuId.toLowerCase()}`;
    byKey.set(k, { ...rec });
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const row of rows) {
    const handleKey = findColumnKey(row, [/creator\s*username|creator\s*handle|handle|username/i]);
    const rawHandle = handleKey ? String(row[handleKey] ?? '').trim() : '';
    if (!rawHandle) continue;

    const handle = rawHandle.startsWith('@') ? rawHandle : `@${rawHandle}`;
    const reqIdKey = findColumnKey(row, [/request\s*id|sample\s*id/i]);
    const requestId = reqIdKey ? String(row[reqIdKey] ?? '').trim() : undefined;

    const skuIdKey = findColumnKey(row, [/seller\s*sku|sku\s*id/i]);
    const prodNameKey = findColumnKey(row, [/product\s*name|item\s*name|sku\s*name/i]);
    const rawSkuId = skuIdKey ? String(row[skuIdKey] ?? '').trim() : '';
    const rawProdName = prodNameKey ? String(row[prodNameKey] ?? '').trim() : '';

    const matchedSku =
      skuById.get(rawSkuId.toLowerCase()) ?? skuByName.get(rawProdName.toLowerCase());
    const skuId = matchedSku?.skuId || rawSkuId || rawProdName || 'UNKNOWN-SKU';
    const skuName = matchedSku?.productName || rawProdName || skuId;

    const followersKey = findColumnKey(row, [/follower/i]);
    const gmvKey = findColumnKey(row, [/l30d\s*gmv|30.*gmv|gmv/i]);
    const sprKey = findColumnKey(row, [/sample\s*post\s*rate|fulfillment\s*rate|spr/i]);
    const statusKey = findColumnKey(row, [/status|stage/i]);
    const repeatKey = findColumnKey(row, [/repeat/i]);
    const qtyKey = findColumnKey(row, [/quantity|qty/i]);
    const trackKey = findColumnKey(row, [/tracking/i]);
    const deliveredKey = findColumnKey(row, [/deliver.*date|deliver.*time/i]);

    const followers = followersKey ? parseCurrencyNumber(row[followersKey]) || null : null;
    const l30dGmv = gmvKey ? parseCurrencyNumber(row[gmvKey]) || null : null;
    let spr: number | null = null;
    if (sprKey && String(row[sprKey] ?? '').trim() !== '') {
      const val = parseCurrencyNumber(row[sprKey]);
      spr = val > 0 && val <= 1 && !String(row[sprKey]).includes('%') ? round2(val * 100) : round2(val);
    }

    const stage = statusKey ? mapRawStatusToStage(String(row[statusKey] ?? '')) : 'pending';
    const isRepeat = repeatKey
      ? /yes|true|1|repeat/i.test(String(row[repeatKey] ?? ''))
      : false;
    const qty = qtyKey ? Math.max(1, Math.round(parseCurrencyNumber(row[qtyKey]))) : 1;
    const trackingNumber = trackKey ? String(row[trackKey] ?? '').trim() || undefined : undefined;
    const deliveredRaw = deliveredKey ? String(row[deliveredKey] ?? '').trim() : '';

    const dedupeKey = requestId
      ? `req:${requestId.toLowerCase()}`
      : `hs:${handle.toLowerCase()}|${skuId.toLowerCase()}`;

    const prev = byKey.get(dedupeKey);
    if (prev) {
      prev.stage = stage;
      if (followers != null) prev.followers = followers;
      if (l30dGmv != null) prev.l30dGmv = l30dGmv;
      if (spr != null) prev.samplePostRatePct = spr;
      if (trackingNumber) prev.trackingNumber = trackingNumber;
      if (deliveredRaw && !prev.deliveredAt) {
        const parsedDate = new Date(deliveredRaw);
        if (!Number.isNaN(parsedDate.getTime())) prev.deliveredAt = parsedDate.toISOString();
      } else if (stage === 'delivered' && !prev.deliveredAt) {
        prev.deliveredAt = new Date().toISOString();
      }
      updatedCount += 1;
    } else {
      const nowIso = new Date().toISOString();
      const parsedDelivered =
        deliveredRaw && !Number.isNaN(new Date(deliveredRaw).getTime())
          ? new Date(deliveredRaw).toISOString()
          : stage === 'delivered'
            ? nowIso
            : undefined;

      byKey.set(dedupeKey, {
        id: `smp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        requestId,
        creatorHandle: handle,
        creatorProfileUrl: `https://www.tiktok.com/${handle}`,
        followers,
        l30dGmv,
        samplePostRatePct: spr,
        isRepeatRequest: isRepeat,
        isBlacklisted: blacklistedHandles.has(handle.toLowerCase()),
        skuId,
        skuName,
        quantity: qty,
        sampleUnitCogs: matchedSku?.cogs ?? 6.5,
        sampleShippingCost: shop.defaultSampleShipCost,
        flatFeePaid: 0,
        commissionRatePct: matchedSku?.defaultAffiliatePct ?? 15,
        stage,
        trackingNumber,
        requestedAt: nowIso,
        deliveredAt: parsedDelivered,
        extensionGranted: false,
        followUpCount: 0,
        attributedUnits: 0,
        attributedGmv: 0,
        notes: 'Imported from Seller Center CSV.',
      });
      addedCount += 1;
    }
  }

  return {
    merged: Array.from(byKey.values()),
    addedCount,
    updatedCount,
  };
}

/**
 * Parses TikTok Seller Center 'Affiliate Center > Affiliate Orders' CSV / XLSX
 * and auto-attributes real completed units & GMV back to each creator's SampleRecord.
 * Automatically ignores Cancelled/Refunded/Unpaid orders and promotes delivered samples to Posted.
 */
export function importAffiliateOrdersFile(
  input: ArrayBuffer | Uint8Array | string,
  existing: SampleRecord[],
  skus: SkuCostItem[],
): AffiliateOrdersImportResult {
  const wb =
    typeof input === 'string'
      ? XLSX.read(input, { type: 'string' })
      : XLSX.read(input, { type: 'array' });

  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  if (!rows.length) {
    return {
      merged: existing,
      matchedOrders: 0,
      skippedCancelledOrders: 0,
      matchedCreators: 0,
      promotedToPostedCount: 0,
      unmatchedHandles: [],
    };
  }

  const skuByName = new Map(skus.map((s) => [s.productName.toLowerCase(), s.skuId.toLowerCase()]));
  const cloned = existing.map((s) => ({ ...s }));

  // Aggregate valid order units & GMV per creatorHandle (+ optional skuId)
  const aggByCreatorSku = new Map<string, { handle: string; skuNorm: string; units: number; gmv: number; orders: number }>();
  let skippedCancelledOrders = 0;

  for (const row of rows) {
    const handleKey = findColumnKey(row, [/creator\s*username|creator\s*handle|affiliate\s*username|handle|creator/i]);
    const rawHandle = handleKey ? String(row[handleKey] ?? '').trim() : '';
    if (!rawHandle || /^(grand\s*)?(sub)?total\b/i.test(rawHandle)) continue;

    const statusKey = findColumnKey(row, [/order\s*status|commission\s*status|status/i]);
    const rawStatus = statusKey ? String(row[statusKey] ?? '').toLowerCase() : '';
    if (/cancel|refund|return|unpaid|fail|ineligible|void/i.test(rawStatus)) {
      skippedCancelledOrders += 1;
      continue;
    }

    const handle = rawHandle.startsWith('@') ? rawHandle.toLowerCase() : `@${rawHandle.toLowerCase()}`;
    const skuKey = findColumnKey(row, [/seller\s*sku|sku\s*id/i]);
    const prodKey = findColumnKey(row, [/product\s*name|item\s*name|sku\s*name/i]);
    const rawSku = skuKey ? String(row[skuKey] ?? '').trim().toLowerCase() : '';
    const rawProd = prodKey ? String(row[prodKey] ?? '').trim().toLowerCase() : '';
    const skuNorm = rawSku || skuByName.get(rawProd) || rawProd;

    const qtyKey = findColumnKey(row, [/quantity|qty|items?\s*sold|units?/i]);
    const gmvKey = findColumnKey(row, [/est\.?\s*gmv|gmv|payment\s*amount|order\s*amount|subtotal|revenue|price/i]);

    const qty = qtyKey ? Math.max(1, Math.round(Math.abs(parseCurrencyNumber(row[qtyKey])))) : 1;
    const gmv = gmvKey ? Math.max(0, parseCurrencyNumber(row[gmvKey])) : 0;

    const bucketKey = `${handle}|${skuNorm}`;
    const prev = aggByCreatorSku.get(bucketKey) ?? {
      handle,
      skuNorm,
      units: 0,
      gmv: 0,
      orders: 0,
    };
    prev.units += qty;
    prev.gmv += gmv;
    prev.orders += 1;
    aggByCreatorSku.set(bucketKey, prev);
  }

  let matchedOrders = 0;
  let promotedToPostedCount = 0;
  const matchedCreatorSet = new Set<string>();
  const unmatchedHandleSet = new Set<string>();
  const touchedSampleIds = new Set<string>();

  for (const agg of aggByCreatorSku.values()) {
    // 1) Exact match on creatorHandle + SKU
    let target = cloned.find(
      (s) =>
        s.creatorHandle.toLowerCase() === agg.handle &&
        (s.skuId.toLowerCase() === agg.skuNorm || s.skuName.toLowerCase() === agg.skuNorm),
    );
    // 2) Fallback: match creator's active/posted sample if SKU string formatting differs slightly
    if (!target) {
      target = cloned.find((s) => s.creatorHandle.toLowerCase() === agg.handle);
    }

    if (!target) {
      unmatchedHandleSet.add(agg.handle);
      continue;
    }

    if (!touchedSampleIds.has(target.id)) {
      // Fresh attribution overwrite for this sync batch so re-importing the same CSV is idempotent
      target.attributedUnits = 0;
      target.attributedGmv = 0;
      touchedSampleIds.add(target.id);
    }

    target.attributedUnits += agg.units;
    target.attributedGmv = round2(target.attributedGmv + agg.gmv);
    matchedOrders += agg.orders;
    matchedCreatorSet.add(agg.handle);

    if (target.stage === 'delivered' || target.stage === 'shipped' || target.stage === 'approved') {
      target.stage = 'posted';
      if (!target.postedAt) target.postedAt = new Date().toISOString();
      promotedToPostedCount += 1;
    }
  }

  return {
    merged: cloned,
    matchedOrders,
    skippedCancelledOrders,
    matchedCreators: matchedCreatorSet.size,
    promotedToPostedCount,
    unmatchedHandles: Array.from(unmatchedHandleSet),
  };
}
