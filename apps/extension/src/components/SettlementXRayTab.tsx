import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  Download,
  FileSpreadsheet,
  Flame,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  REGION_PRESETS,
  analyzeSettlementWorkbook,
  createDemoSettlementCsv,
  type SampleRecord,
  type SettlementBatchSummary,
  type SettlementColumnMapping,
  type ShopProfile,
  type SkuCostItem,
} from '@marginseed/core';
import {
  buildSettlementMarkdownReport,
  buildSettlementSkuCsv,
  downloadTextFile,
} from '../lib/exporter';

interface SettlementXRayTabProps {
  shop: ShopProfile;
  skus: SkuCostItem[];
  samples: SampleRecord[];
  settlement: SettlementBatchSummary | null;
  savedMapping?: SettlementColumnMapping;
  onUpdateSettlement: (summary: SettlementBatchSummary) => void;
  onSaveCustomMapping: (mapping: SettlementColumnMapping) => void;
  onUpsertSkuCogs: (skuId: string, productName: string, cogs: number, retailPrice: number) => void;
}

const MAPPER_FIELDS: Array<{ key: keyof SettlementColumnMapping; label: string }> = [
  { key: 'grossSales', label: 'Gross Sales / Subtotal' },
  { key: 'netSettlement', label: 'Net Settlement Payout' },
  { key: 'skuId', label: 'Seller SKU ID' },
  { key: 'productName', label: 'Product Name' },
  { key: 'referralFee', label: 'Platform Referral Fee' },
  { key: 'affiliateCommission', label: 'Affiliate Commission' },
  { key: 'shippingFee', label: 'Shipping / FBT Fee' },
  { key: 'refunds', label: 'Refunds Amount' },
  { key: 'type', label: 'Row Type (Order/Refund)' },
  { key: 'orderDate', label: 'Order / Statement Date' },
];

export const SettlementXRayTab: React.FC<SettlementXRayTabProps> = ({
  shop,
  skus,
  samples,
  settlement,
  savedMapping,
  onUpdateSettlement,
  onSaveCustomMapping,
  onUpsertSkuCogs,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [adSpend, setAdSpend] = useState<number>(settlement?.gmvMaxAdSpend ?? 420);
  const [rawSource, setRawSource] = useState<{ name: string; data: ArrayBuffer | string } | null>(
    null,
  );
  const [error, setError] = useState<string>('');
  const [inlineCogsDraft, setInlineCogsDraft] = useState<Record<string, string>>({});
  const [showMapper, setShowMapper] = useState<boolean>(Boolean(settlement?.needsMappingReview));
  const [draftMapping, setDraftMapping] = useState<SettlementColumnMapping>(
    settlement?.mappingUsed ?? savedMapping ?? {},
  );

  const sym = REGION_PRESETS[shop.region].currencySymbol;
  const fmt = (n: number) => `${n < 0 ? '-' : ''}${sym}${Math.abs(n).toFixed(2)}`;

  const runAnalysis = (
    sourceData: ArrayBuffer | string,
    fileName: string,
    overrideAdSpend?: number,
    overrideSkus?: SkuCostItem[],
    overrideMapping?: SettlementColumnMapping,
  ) => {
    try {
      setError('');
      const summary = analyzeSettlementWorkbook(sourceData, {
        fileName,
        skus: overrideSkus ?? skus,
        samples,
        gmvMaxAdSpend: overrideAdSpend ?? adSpend,
        customMapping: overrideMapping ?? savedMapping,
      });
      onUpdateSettlement(summary);
      setDraftMapping(summary.mappingUsed);
      if (summary.needsMappingReview) {
        setShowMapper(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse settlement file.');
    }
  };

  const handleFileSelected = async (file: File) => {
    const isCsv = file.name.toLowerCase().endsWith('.csv');
    const data = isCsv ? await file.text() : await file.arrayBuffer();
    setRawSource({ name: file.name, data });
    runAnalysis(data, file.name);
  };

  const handleLoadDemoSettlement = () => {
    const csv = createDemoSettlementCsv();
    const fileName = 'demo-us-nov-2026-settlement.csv';
    setRawSource({ name: fileName, data: csv });
    setAdSpend(420);
    setShowMapper(false);
    runAnalysis(csv, fileName, 420, undefined, {});
  };

  const handleApplyMapping = () => {
    onSaveCustomMapping(draftMapping);
    if (rawSource) {
      runAnalysis(rawSource.data, rawSource.name, adSpend, skus, draftMapping);
      setShowMapper(false);
    } else {
      setError('Re-upload your file (or click Demo 30d) to apply the saved column mapping.');
    }
  };

  const handleAdSpendChange = (nextAd: number) => {
    const clean = Number.isFinite(nextAd) ? Math.max(0, nextAd) : 0;
    setAdSpend(clean);
    if (rawSource) {
      runAnalysis(rawSource.data, rawSource.name, clean);
    } else if (settlement) {
      const trueNetProfit =
        settlement.netSettlementPayout -
        settlement.totalCogs -
        clean -
        settlement.sampleWriteOffCost;
      const trueNetMarginPct =
        settlement.grossSales > 0 ? (trueNetProfit / settlement.grossSales) * 100 : 0;
      onUpdateSettlement({
        ...settlement,
        gmvMaxAdSpend: clean,
        trueNetProfit: Math.round(trueNetProfit * 100) / 100,
        trueNetMarginPct: Math.round(trueNetMarginPct * 100) / 100,
      });
    }
  };

  const handleSaveInlineCogs = (skuId: string, productName: string, estRetail: number) => {
    const parsed = Number.parseFloat(inlineCogsDraft[skuId] ?? '');
    if (!Number.isFinite(parsed) || parsed < 0) return;
    onUpsertSkuCogs(skuId, productName, parsed, estRetail);
    const updatedSkus: SkuCostItem[] = [
      ...skus.filter((s) => s.skuId.toLowerCase() !== skuId.toLowerCase()),
      {
        skuId,
        productName,
        retailPrice: estRetail,
        cogs: parsed,
        packagingCost: 0.75,
        fulfillmentMode: 'FBT',
        fulfillmentCost: REGION_PRESETS[shop.region].fbtBaseFulfillment,
        defaultAffiliatePct: 15,
        updatedAt: new Date().toISOString(),
      },
    ];
    if (rawSource) {
      runAnalysis(rawSource.data, rawSource.name, adSpend, updatedSkus);
    }
  };

  const waterfallRows = settlement
    ? [
        { label: 'Gross Sales (GMV)', value: settlement.grossSales, tone: 'text-white font-semibold' },
        { label: 'Refunds & Cancellations', value: -settlement.refundsTotal, tone: 'text-rose-300' },
        {
          label: 'Platform Referral Fees',
          value: -settlement.platformReferralFees,
          tone: 'text-rose-300',
        },
        {
          label: 'Creator Affiliate Commissions',
          value: -settlement.affiliateCommissions,
          tone: 'text-fuchsia-300',
        },
        {
          label: 'Shipping & Subsidies (Net)',
          value: settlement.shippingNet,
          tone: settlement.shippingNet < 0 ? 'text-amber-300' : 'text-emerald-300',
        },
        {
          label: 'Refund Admin Fees + Adjustments',
          value: -settlement.refundAdminFees + settlement.otherAdjustments,
          tone: 'text-slate-300',
        },
        {
          label: 'Net Settlement Payout (Bank)',
          value: settlement.netSettlementPayout,
          tone: 'text-sky-300 font-semibold border-t border-slate-800 pt-1.5',
        },
        { label: 'SKU COGS + Packaging', value: -settlement.totalCogs, tone: 'text-slate-300' },
        { label: 'GMV Max Ad Spend', value: -settlement.gmvMaxAdSpend, tone: 'text-amber-300' },
        {
          label: 'CRM Free Sample Write-Offs',
          value: -settlement.sampleWriteOffCost,
          tone: 'text-rose-300',
        },
      ]
    : [];

  return (
    <div className="space-y-3 pb-4">
      {/* Upload Dropzone */}
      <div className="rounded-xl bg-slate-900/80 border border-dashed border-slate-700 p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              TikTok Settlement X-Ray (100% Local)
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Drop official <code className="text-slate-300">.xlsx</code> or{' '}
              <code className="text-slate-300">.csv</code> from{' '}
              <em>Seller Center → Finances → Statements</em>. Auto-filters Total rows.
            </p>
          </div>
        </div>

        <input
          id="settlement-file-upload"
          name="settlementFile"
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFileSelected(f);
            e.target.value = '';
          }}
        />

        <div className="mt-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs py-2 px-2.5 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload XLSX / CSV
          </button>
          <button
            type="button"
            onClick={handleLoadDemoSettlement}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium py-2 px-2.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Demo 30d
          </button>
          {settlement && settlement.detectedHeaders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setDraftMapping(settlement.mappingUsed);
                setShowMapper((v) => !v);
              }}
              title="Fix or customize column mapping"
              className={`inline-flex items-center gap-1 rounded-lg border text-xs font-medium py-2 px-2 ${
                showMapper || settlement.needsMappingReview
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Map
            </button>
          )}
        </div>

        {/* Period GMV Max Ad Spend input */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-800/80 flex items-center justify-between gap-2">
          <label htmlFor="settlement-ad-spend" className="text-[11px] text-slate-400">
            Period GMV Max Ad Spend:
          </label>
          <div className="relative w-28">
            <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">{sym}</span>
            <input
              id="settlement-ad-spend"
              name="gmvMaxAdSpend"
              type="number"
              step="10"
              value={adSpend}
              onChange={(e) => handleAdSpendChange(Number.parseFloat(e.target.value))}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-6 pr-2 py-1 text-xs text-white text-right focus:outline-none focus:border-emerald-400"
            />
          </div>
        </div>

        {error && (
          <div className="mt-2 rounded-lg bg-rose-950/60 border border-rose-500/40 p-2 text-[11px] text-rose-200">
            {error}
          </div>
        )}
      </div>

      {/* Column Mapping Fallback Drawer */}
      {settlement && showMapper && settlement.detectedHeaders.length > 0 && (
        <div className="rounded-xl bg-amber-950/30 border border-amber-500/40 p-3 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-bold text-amber-200">
                Custom Column Mapping ({settlement.detectedHeaders.length} headers found)
              </h3>
              <p className="text-[10px] text-amber-100/80 mt-0.5">
                {settlement.needsMappingReview
                  ? 'Unrecognized regional headers detected — align key columns below and recalculate.'
                  : 'Override any auto-detected TikTok column and save it for future uploads.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {MAPPER_FIELDS.map(({ key, label }) => (
              <label key={key} className="block">
                <span className="block text-[10px] text-slate-300 mb-0.5">{label}</span>
                <select
                  id={`map-${key}`}
                  name={`map_${key}`}
                  value={draftMapping[key] ?? ''}
                  onChange={(e) =>
                    setDraftMapping((prev) => ({
                      ...prev,
                      [key]: e.target.value || undefined,
                    }))
                  }
                  className="w-full rounded-md bg-slate-950 border border-slate-700 px-1.5 py-1 text-[10px] text-slate-100"
                >
                  <option value="">(Not mapped)</option>
                  {settlement.detectedHeaders.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowMapper(false)}
              className="px-2.5 py-1 rounded-lg text-[11px] text-slate-300 hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleApplyMapping}
              className="rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] px-3 py-1"
            >
              Apply & Save Mapping
            </button>
          </div>
        </div>
      )}

      {settlement && (
        <>
          {/* Summary Row Hygiene Notice */}
          {settlement.skippedSummaryRowsCount > 0 && (
            <div className="rounded-lg bg-emerald-950/35 border border-emerald-500/30 px-2.5 py-1.5 text-[10px] text-emerald-200 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>
                Filtered out <strong>{settlement.skippedSummaryRowsCount}</strong> Excel/CSV Total
                summary row(s) to prevent double-counting.
              </span>
            </div>
          )}

          {/* True Net Profit Hero */}
          <div
            className={`rounded-xl border p-3 ${
              settlement.trueNetProfit < 0
                ? 'bg-rose-500/15 border-rose-500/40'
                : 'bg-emerald-500/15 border-emerald-500/40'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-300">
                  True Net Profit ({settlement.periodStart} → {settlement.periodEnd})
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-white">
                    {fmt(settlement.trueNetProfit)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      settlement.trueNetProfit < 0 ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {settlement.trueNetMarginPct.toFixed(1)}% real margin
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {settlement.orderCount} orders · {settlement.refundOrderCount} refunds · Bank
                  Payout: <strong>{fmt(settlement.netSettlementPayout)}</strong>
                </div>
              </div>

              {settlement.bleedingSkuCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 border border-rose-400/40 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                  <Flame className="w-3 h-3" />
                  {settlement.bleedingSkuCount} Bleeding SKU
                </span>
              )}
            </div>
          </div>

          {/* Profit Waterfall */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-1.5">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-xs font-semibold text-slate-200">True P&L Waterfall</h3>
              <span className="text-[10px] text-slate-500 truncate max-w-[160px]">
                {settlement.sheetName}
              </span>
            </div>
            {waterfallRows.map((row) => (
              <div
                key={row.label}
                className={`flex items-center justify-between text-[11px] ${row.tone}`}
              >
                <span>{row.label}</span>
                <span className="font-mono">{fmt(row.value)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between text-xs font-bold text-white border-t border-slate-700 pt-2 mt-1">
              <span>TRUE NET PROFIT</span>
              <span
                className={`font-mono ${
                  settlement.trueNetProfit < 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {fmt(settlement.trueNetProfit)}
              </span>
            </div>
          </div>

          {/* SKU Profitability Leaderboard */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-200">
                SKU P&L Leaderboard ({settlement.skuBreakdown.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'marginseed-pnl-report.md',
                      buildSettlementMarkdownReport(settlement, sym),
                      'text/markdown;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] text-slate-200"
                >
                  <Download className="w-3 h-3" />
                  MD
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'marginseed-sku-pnl.csv',
                      buildSettlementSkuCsv(settlement),
                      'text/csv;charset=utf-8',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] text-slate-200"
                >
                  <Download className="w-3 h-3" />
                  CSV
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {settlement.skuBreakdown.map((item) => (
                <div
                  key={item.skuId}
                  className={`rounded-lg border p-2.5 ${
                    item.isBleeding
                      ? 'bg-rose-950/30 border-rose-500/40'
                      : 'bg-slate-950/60 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white truncate">
                          {item.productName}
                        </span>
                        {item.isBleeding && (
                          <span className="shrink-0 inline-flex items-center gap-0.5 rounded bg-rose-500/25 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 uppercase">
                            <AlertOctagon className="w-2.5 h-2.5" />
                            Bleeding
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {item.skuId} · {item.unitsSold} sold · {item.returnRatePct}% returns · GMV{' '}
                        {fmt(item.grossSales)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-bold font-mono ${
                          item.trueNetProfit < 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {fmt(item.trueNetProfit)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {item.trueNetMarginPct.toFixed(1)}% margin
                      </div>
                    </div>
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[10px] text-slate-400">
                    <span>Ref: {fmt(-item.platformReferralFees)}</span>
                    <span>Aff: {fmt(-item.affiliateCommissions)}</span>
                    <span>COGS: {fmt(-item.cogsTotal)}</span>
                    {item.sampleCostAllocated > 0 && (
                      <span className="text-amber-300">
                        Samples: {fmt(-item.sampleCostAllocated)}
                      </span>
                    )}
                  </div>

                  {item.missingCogs && (
                    <div className="mt-2 pt-2 border-t border-slate-800 flex items-center gap-1.5">
                      <label htmlFor={`cogs-${item.skuId}`} className="text-[10px] text-amber-300">
                        Missing COGS:
                      </label>
                      <input
                        id={`cogs-${item.skuId}`}
                        name={`cogs_${item.skuId}`}
                        type="number"
                        step="0.01"
                        placeholder="Unit COGS"
                        value={inlineCogsDraft[item.skuId] ?? ''}
                        onChange={(e) =>
                          setInlineCogsDraft((prev) => ({
                            ...prev,
                            [item.skuId]: e.target.value,
                          }))
                        }
                        className="w-20 rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[11px] text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveInlineCogs(
                            item.skuId,
                            item.productName,
                            item.unitsSold > 0 ? item.grossSales / item.unitsSold : 24.99,
                          )
                        }
                        className="rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
                      >
                        Save & Recalc
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
