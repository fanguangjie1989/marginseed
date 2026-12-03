import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Chrome,
  Clock,
  FileSpreadsheet,
  Flame,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  REGION_PRESETS,
  analyzeSettlementWorkbook,
  calculateUnitProfit,
  createDefaultProfitInput,
  createDemoSamples,
  createDemoSettlementCsv,
  createDemoSkus,
  type ProfitCalcInput,
  type SettlementBatchSummary,
  type SettlementColumnMapping,
  type ShopRegion,
} from '@marginseed/core';

const WEB_MAPPER_FIELDS: Array<{ key: keyof SettlementColumnMapping; label: string }> = [
  { key: 'grossSales', label: 'Gross Sales' },
  { key: 'netSettlement', label: 'Net Settlement' },
  { key: 'skuId', label: 'Seller SKU' },
  { key: 'productName', label: 'Product Name' },
  { key: 'referralFee', label: 'Referral Fee' },
  { key: 'affiliateCommission', label: 'Affiliate Comm' },
  { key: 'shippingFee', label: 'Shipping Fee' },
  { key: 'refunds', label: 'Refunds' },
];

export const App: React.FC = () => {
  const [input, setInput] = useState<ProfitCalcInput>(() => createDefaultProfitInput('US'));
  const [settlement, setSettlement] = useState<SettlementBatchSummary | null>(null);
  const [rawSource, setRawSource] = useState<{ name: string; data: ArrayBuffer | string } | null>(
    null,
  );
  const [showMapper, setShowMapper] = useState(false);
  const [draftMapping, setDraftMapping] = useState<SettlementColumnMapping>({});
  const [adSpend, setAdSpend] = useState<number>(420);

  // Real Early Access Waitlist state
  const [email, setEmail] = useState('');
  const [gmvTier, setGmvTier] = useState('$10k–$50k/mo');
  const [topPain, setTopPain] = useState('gmv_max_and_margins');
  const [submitting, setSubmitting] = useState(false);
  const [waitlistStatus, setWaitlistStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [waitlistMsg, setWaitlistMsg] = useState('');

  const fileRef = useRef<HTMLInputElement | null>(null);

  const preset = REGION_PRESETS[input.region];
  const sym = preset.currencySymbol;
  const result = calculateUnitProfit(input);
  const fmt = (n: number) => `${n < 0 ? '-' : ''}${sym}${Math.abs(n).toFixed(2)}`;

  const handleRegionChange = (region: ShopRegion) => {
    const p = REGION_PRESETS[region];
    setInput((prev) => ({
      ...prev,
      region,
      currency: p.currency,
      referralFeePct: p.referralFeePct,
      fulfillmentCost: p.fbtBaseFulfillment,
      returnShippingLoss: p.defaultReturnShipLoss,
    }));
  };

  const update = <K extends keyof ProfitCalcInput>(key: K, val: ProfitCalcInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const runSettlementParse = (
    data: ArrayBuffer | string,
    fileName: string,
    useDemoSamples: boolean,
    customMapping?: SettlementColumnMapping,
  ) => {
    const summary = analyzeSettlementWorkbook(data, {
      fileName,
      skus: createDemoSkus(),
      samples: useDemoSamples ? createDemoSamples() : undefined,
      gmvMaxAdSpend: adSpend,
      customMapping,
    });
    setSettlement(summary);
    setDraftMapping(summary.mappingUsed);
    if (summary.needsMappingReview) {
      setShowMapper(true);
    }
  };

  const handleUploadSettlement = async (file: File) => {
    const data = file.name.toLowerCase().endsWith('.csv')
      ? await file.text()
      : await file.arrayBuffer();
    setRawSource({ name: file.name, data });
    runSettlementParse(data, file.name, false);
  };

  const handleLoadDemoSettlement = () => {
    const csv = createDemoSettlementCsv();
    const name = 'demo-us-nov-2026-settlement.csv';
    setRawSource({ name, data: csv });
    setShowMapper(false);
    runSettlementParse(csv, name, true);
  };

  const handleApplyWebMapping = () => {
    if (!rawSource) return;
    runSettlementParse(
      rawSource.data,
      rawSource.name,
      rawSource.name.startsWith('demo-'),
      draftMapping,
    );
    setShowMapper(false);
  };

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setSubmitting(true);
    setWaitlistStatus('idle');
    setWaitlistMsg('');

    const endpoint = import.meta.env.VITE_WAITLIST_ENDPOINT || '/api/waitlist';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          email: cleanEmail,
          gmvTier,
          topPain,
          source: 'marginseed_web_calculator',
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (res.ok && payload.ok !== false) {
        setWaitlistStatus('success');
        setWaitlistMsg(
          payload.message || "You're on the Founding Seller list! Watch your inbox for your code.",
        );
        setEmail('');
      } else {
        setWaitlistStatus('error');
        setWaitlistMsg(
          payload.error ||
            `Signup service returned ${res.status}. Configure Cloudflare Pages Function env vars or VITE_WAITLIST_ENDPOINT.`,
        );
      }
    } catch {
      setWaitlistStatus('error');
      setWaitlistMsg(
        'Could not reach /api/waitlist (normal in local Vite preview; works live on Cloudflare Pages or with VITE_WAITLIST_ENDPOINT).',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Sprout className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <span className="font-bold text-white tracking-tight text-base">MarginSeed</span>
              <span className="ml-2 hidden sm:inline-block rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 uppercase">
                US & UK TikTok Shop
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-300">
            <a href="#calculator" className="hover:text-white transition">
              Free Calculator
            </a>
            <a href="#xray" className="hover:text-white transition">
              Settlement X-Ray
            </a>
            <a href="#compare" className="hover:text-white transition">
              Compare
            </a>
            <a href="#pricing" className="hover:text-white transition">
              Pricing
            </a>
          </nav>

          <a
            href="#install"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-3.5 py-2 transition"
          >
            <Chrome className="w-4 h-4" />
            Add Chrome Side Panel
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-6xl mx-auto px-4 pt-12 pb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 border border-slate-800 px-3.5 py-1 text-xs text-emerald-300 mb-5">
          <ShieldCheck className="w-3.5 h-3.5" />
          100% Local-First · Zero Auto-DM Bots · Zero Shop Ban Risk
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.15]">
          Stop Losing Money to{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-300">
            GMV Max Double-Dipping
          </span>{' '}
          & Ghosting Free Samples
        </h1>

        <p className="mt-4 text-sm sm:text-lg text-slate-400 max-w-2xl mx-auto">
          The lightweight <strong className="text-slate-200">True Net Profit Guard</strong> +{' '}
          <strong className="text-slate-200">14-Day Creator Sample CRM</strong> built for US & UK
          TikTok Shop sellers. Get 80% of Cruva + Kixmon inside your Chrome Side Panel for{' '}
          <strong className="text-emerald-300">$29/mo</strong> — not $199+/mo.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#calculator"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm px-5 py-3 transition"
          >
            Run Free GMV Max Profit Audit
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="#xray"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold text-sm px-5 py-3 transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            Try Settlement XLSX X-Ray ($0)
          </a>
        </div>
      </section>

      {/* Interactive Free Calculator (Engineering-as-Marketing SEO Core) */}
      <section id="calculator" className="max-w-6xl mx-auto px-4 py-8">
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 sm:p-7 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
            <div>
              <h2 className="text-xl font-bold text-white">
                Free 2026 TikTok Shop True Profit & GMV Max Break-Even Calculator
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Includes US (6%) / UK (9%) referral base, FBT, 20% refund admin cap, return drag,
                free sample amortization & Affiliate-Inclusive GMV Max ROI.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-950 border border-slate-800 p-1">
              {(['US', 'UK'] as ShopRegion[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRegionChange(r)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                    input.region === r
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r === 'US' ? 'US · USD (6%)' : 'UK · GBP (9%)'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid lg:grid-cols-12 gap-6">
            {/* Left Inputs */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {(
                [
                  ['Retail Price', 'retailPrice', sym, ''],
                  ['Seller Voucher', 'sellerDiscount', sym, ''],
                  ['Product COGS', 'cogs', sym, ''],
                  ['FBT / Ship Cost', 'fulfillmentCost', sym, ''],
                  ['Buyer Paid Ship', 'buyerPaidShipping', sym, ''],
                  ['Packaging', 'packagingCost', sym, ''],
                  ['Referral Fee %', 'referralFeePct', '', '%'],
                  ['Affiliate Comm %', 'affiliateCommissionPct', '', '%'],
                  ['Affiliate Share %', 'affiliateOrderSharePct', '', '%'],
                  ['GMV Max Ad %', 'gmvMaxAdSpendPct', '', '%'],
                  ['Return Rate %', 'returnRatePct', '', '%'],
                  ['Sample / Sold Unit', 'sampleCostPerUnit', sym, ''],
                ] as Array<[string, keyof ProfitCalcInput, string, string]>
              ).map(([label, field, prefix, suffix]) => (
                <label key={field} htmlFor={`calc-${field}`} className="block">
                  <span className="block text-xs font-medium text-slate-400 mb-1.5">{label}</span>
                  <div className="relative">
                    {prefix && (
                      <span className="absolute left-3 top-2.5 text-xs text-slate-400">
                        {prefix}
                      </span>
                    )}
                    <input
                      id={`calc-${field}`}
                      name={field}
                      type="number"
                      step="0.1"
                      value={Number(input[field])}
                      onChange={(e) =>
                        update(field, (Number.parseFloat(e.target.value) || 0) as never)
                      }
                      className={`w-full rounded-xl bg-slate-950 border border-slate-700/90 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 ${
                        prefix ? 'pl-7' : 'pl-3'
                      } ${suffix ? 'pr-7' : 'pr-3'}`}
                    />
                    {suffix && (
                      <span className="absolute right-3 top-2.5 text-xs text-slate-400">
                        {suffix}
                      </span>
                    )}
                  </div>
                </label>
              ))}
            </div>

            {/* Right Results Dashboard */}
            <div className="lg:col-span-5 space-y-3.5">
              <div
                className={`rounded-2xl border p-4 ${
                  result.status === 'bleeding'
                    ? 'bg-rose-500/15 border-rose-500/40'
                    : result.status === 'thin'
                      ? 'bg-amber-500/15 border-amber-500/40'
                      : 'bg-emerald-500/15 border-emerald-500/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                  <span className="inline-flex items-center gap-1.5">
                    {result.status === 'bleeding' ? (
                      <Flame className="w-4 h-4 text-rose-400" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    Affiliate + GMV Max Order Net Profit
                  </span>
                </div>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-4xl font-extrabold text-white">
                    {fmt(result.finalNetProfitAffiliate)}
                  </span>
                  <span className="text-sm font-bold text-slate-200">
                    ({result.finalNetMarginAffiliatePct.toFixed(1)}% margin)
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Blended store net profit ({input.affiliateOrderSharePct}% affiliate share):{' '}
                  <strong className="text-white">
                    {fmt(result.finalNetProfitBlended)} ({result.finalNetMarginBlendedPct.toFixed(1)}%)
                  </strong>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
                  <div className="text-[11px] uppercase text-slate-400">
                    Max Safe Affiliate %
                  </div>
                  <div className="text-2xl font-bold text-emerald-400 mt-1">
                    {result.maxSafeAffiliatePctForTarget.toFixed(1)}%
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Break-even cap: {result.breakEvenAffiliatePct.toFixed(1)}%
                  </div>
                </div>

                <div className="rounded-xl bg-slate-950/90 border border-slate-800 p-3.5">
                  <div className="text-[11px] uppercase text-slate-400 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    GMV Max Safe ROI
                  </div>
                  <div className="text-2xl font-bold text-white mt-1">
                    {result.recommendedGmvMaxRoiRange
                      ? `${result.recommendedGmvMaxRoiRange.min}x–${result.recommendedGmvMaxRoiRange.max}x`
                      : 'N/A'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Aff+Ad BE: {result.breakEvenBlendedRoi ? `${result.breakEvenBlendedRoi}x` : 'N/A'}
                  </div>
                </div>
              </div>

              {result.warnings.length > 0 && (
                <div className="rounded-xl bg-rose-950/40 border border-rose-500/35 p-3 space-y-1.5">
                  {result.warnings.map((w, i) => (
                    <div key={i} className="text-xs text-rose-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-xs text-slate-300 grid grid-cols-2 gap-1.5">
                <span>Referral ({input.referralFeePct}%): {fmt(-result.referralFee)}</span>
                <span>Affiliate ({input.affiliateCommissionPct}%): {fmt(-result.affiliateCommission)}</span>
                <span>Return Drag: {fmt(-result.expectedReturnLossPerUnit)}</span>
                <span>Refund Admin Cap: {fmt(result.refundAdminFeePerReturn)}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Local Settlement XLSX / CSV X-Ray Demo Section */}
      <section id="xray" className="max-w-6xl mx-auto px-4 py-8">
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">
                Instant TikTok Shop Settlement XLSX / CSV X-Ray (100% Browser-Local)
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                "The Seller Center dashboard lies — the settlement file is where the truth lives."
                Auto-filters Excel Total rows and lets you remap custom columns in seconds.
              </p>
            </div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <input
                id="web-settlement-file"
                name="webSettlementFile"
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadSettlement(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-4 py-2.5"
              >
                <Upload className="w-4 h-4" />
                Upload Statement XLSX / CSV
              </button>
              <button
                type="button"
                onClick={handleLoadDemoSettlement}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-semibold text-xs px-4 py-2.5"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                Load 30-Day Demo Store
              </button>
              {settlement && settlement.detectedHeaders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMapper((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs px-3 py-2.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Map Columns
                </button>
              )}
            </div>
          </div>

          {settlement && showMapper && settlement.detectedHeaders.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-950/30 border border-amber-500/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-200">
                  Custom Column Mapper ({settlement.detectedHeaders.length} columns detected)
                </span>
                <button
                  type="button"
                  onClick={handleApplyWebMapping}
                  className="rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-3 py-1.5"
                >
                  Apply & Recalculate
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {WEB_MAPPER_FIELDS.map(({ key, label }) => (
                  <label key={key} htmlFor={`web-map-${key}`} className="block">
                    <span className="block text-[11px] text-slate-300 mb-1">{label}</span>
                    <select
                      id={`web-map-${key}`}
                      name={`web_map_${key}`}
                      value={draftMapping[key] ?? ''}
                      onChange={(e) =>
                        setDraftMapping((prev) => ({
                          ...prev,
                          [key]: e.target.value || undefined,
                        }))
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-white"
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
            </div>
          )}

          {settlement && (
            <div className="mt-6 grid md:grid-cols-12 gap-5">
              <div className="md:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-400 pb-1 border-b border-slate-800">
                  <span>
                    {settlement.fileName} ({settlement.periodStart} → {settlement.periodEnd})
                  </span>
                  <span>{settlement.orderCount} orders</span>
                </div>
                {settlement.skippedSummaryRowsCount > 0 && (
                  <div className="text-[11px] text-emerald-300">
                    ✓ Filtered {settlement.skippedSummaryRowsCount} Total summary row(s)
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-300">Gross Sales (GMV)</span>
                  <span className="font-mono text-white font-semibold">
                    {fmt(settlement.grossSales)}
                  </span>
                </div>
                <div className="flex justify-between text-rose-300">
                  <span>Refunds & Platform + Affiliate Fees</span>
                  <span className="font-mono">
                    {fmt(
                      -(
                        settlement.refundsTotal +
                        settlement.platformReferralFees +
                        settlement.affiliateCommissions +
                        settlement.refundAdminFees
                      ),
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-sky-300 font-semibold pt-1 border-t border-slate-800">
                  <span>Bank Net Settlement</span>
                  <span className="font-mono">{fmt(settlement.netSettlementPayout)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Matched SKU COGS</span>
                  <span className="font-mono">{fmt(-settlement.totalCogs)}</span>
                </div>
                <div className="flex justify-between items-center text-amber-300">
                  <label htmlFor="web-ad-spend">GMV Max Ad Spend</label>
                  <input
                    id="web-ad-spend"
                    name="webAdSpend"
                    type="number"
                    value={adSpend}
                    onChange={(e) => {
                      const next = Number.parseFloat(e.target.value) || 0;
                      setAdSpend(next);
                      const nextProfit =
                        settlement.netSettlementPayout -
                        settlement.totalCogs -
                        next -
                        settlement.sampleWriteOffCost;
                      setSettlement({
                        ...settlement,
                        gmvMaxAdSpend: next,
                        trueNetProfit: Math.round(nextProfit * 100) / 100,
                        trueNetMarginPct:
                          settlement.grossSales > 0
                            ? Math.round((nextProfit / settlement.grossSales) * 1000) / 10
                            : 0,
                      });
                    }}
                    className="w-24 rounded bg-slate-900 border border-slate-700 px-2 py-0.5 text-right font-mono text-white"
                  />
                </div>
                <div className="flex justify-between text-rose-300">
                  <span>CRM Free Sample Write-Offs</span>
                  <span className="font-mono">{fmt(-settlement.sampleWriteOffCost)}</span>
                </div>
                <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-700">
                  <span className="text-white">TRUE NET PROFIT</span>
                  <span
                    className={`font-mono ${
                      settlement.trueNetProfit < 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {fmt(settlement.trueNetProfit)} ({settlement.trueNetMarginPct.toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div className="md:col-span-7 space-y-2.5">
                {settlement.skuBreakdown.map((sku) => (
                  <div
                    key={sku.skuId}
                    className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                      sku.isBleeding
                        ? 'bg-rose-950/35 border-rose-500/45'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{sku.productName}</span>
                        {sku.isBleeding && (
                          <span className="rounded-full bg-rose-500/25 border border-rose-400/40 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                            BLEEDING SKU
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5">
                        {sku.skuId} · {sku.unitsSold} sold · {sku.returnRatePct}% returns · GMV{' '}
                        {fmt(sku.grossSales)} · Samples {fmt(-sku.sampleCostAllocated)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-bold font-mono ${
                          sku.trueNetProfit < 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {fmt(sku.trueNetProfit)}
                      </div>
                      <div className="text-xs text-slate-400">
                        {sku.trueNetMarginPct.toFixed(1)}% margin
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Competitor Comparison Table (AEO / SEO Optimized) */}
      <section id="compare" className="max-w-6xl mx-auto px-4 py-10">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-white">
            Why Sellers Switch from $199/mo Auto-DM Suites & Messy Sheets
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            The only affordable tool combining True Net Profit Accounting + 14-Day Sample Anti-Ghosting CRM.
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-900 text-slate-300 border-b border-slate-800">
              <tr>
                <th className="p-3.5">Capability</th>
                <th className="p-3.5 text-emerald-300 font-bold">MarginSeed ($29/mo)</th>
                <th className="p-3.5">Cruva / Euka ($199–$599/mo)</th>
                <th className="p-3.5">Kixmon / CogsIQ ($19–$25/mo)</th>
                <th className="p-3.5">Google Sheets ($0)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-300">
              <tr>
                <td className="p-3.5 font-medium text-white">GMV Max & Safe Affiliate Margin Guard</td>
                <td className="p-3.5 text-emerald-300 font-semibold">Yes (US 6% & UK 9%)</td>
                <td className="p-3.5">Cruva only ($199+)</td>
                <td className="p-3.5">Post-order P&L only</td>
                <td className="p-3.5">Manual formulas break</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-white">Settlement XLSX X-Ray + Sample Cost Link</td>
                <td className="p-3.5 text-emerald-300 font-semibold">Yes (100% Local, 0 OAuth)</td>
                <td className="p-3.5">API required</td>
                <td className="p-3.5">No sample CRM write-off link</td>
                <td className="p-3.5">Hours of manual sorting</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-white">Pre-Approval Break-Even & 14-Day SPR Radar</td>
                <td className="p-3.5 text-emerald-300 font-semibold">Built into Chrome Side Panel</td>
                <td className="p-3.5">Yes ($199+/mo)</td>
                <td className="p-3.5 text-rose-300">None</td>
                <td className="p-3.5">Breaks past 20 creators</td>
              </tr>
              <tr>
                <td className="p-3.5 font-medium text-white">Account Safety (No Spam Bot Ban Risk)</td>
                <td className="p-3.5 text-emerald-300 font-semibold">100% Zero-Ban Human-in-Loop</td>
                <td className="p-3.5 text-amber-300">Auto-DM spam fatigue risk</td>
                <td className="p-3.5">Safe (read-only)</td>
                <td className="p-3.5">Safe</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 py-10">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-white">Simple, Margin-Friendly Pricing</h2>
          <p className="text-sm text-slate-400 mt-1">
            Catching just 2 ghosting samples or 1 bleeding SKU pays for a full year.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            {
              name: 'Free Starter',
              price: '$0',
              sub: 'Forever free · No credit card',
              highlight: false,
              features: [
                'Unlimited US/UK Profit & GMV Max Guard',
                'Track up to 15 active Creator Samples',
                'Local Settlement XLSX/CSV X-Ray',
                'Proven Day-1 / Day-7 / Day-12 DM Templates',
              ],
            },
            {
              name: 'Pro Seller',
              price: '$29',
              sub: 'per month ($24/mo billed yearly)',
              highlight: true,
              features: [
                'Unlimited Creator Samples & Blacklist',
                '14-Day SPR Ghosting Radar & Cash-at-Risk',
                'Affiliate Orders CSV auto-ROI attribution',
                'AI Follow-Up Copilot (Nano + Cloud/BYOK)',
              ],
            },
            {
              name: 'Growth / Agency',
              price: '$59',
              sub: 'per month · Up to 5 shops & 3 VA seats',
              highlight: false,
              features: [
                'Everything in Pro Seller',
                'Multi-shop switching for TAP/TSP & VAs',
                'Accountant-ready PDF/CSV P&L exports',
                'Founding Pass option: $99 one-time (first 50)',
              ],
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`rounded-2xl border p-6 flex flex-col ${
                tier.highlight
                  ? 'bg-emerald-950/25 border-emerald-500/60 shadow-xl shadow-emerald-900/20'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">{tier.name}</h3>
                {tier.highlight && (
                  <span className="rounded-full bg-emerald-500 text-slate-950 px-2.5 py-0.5 text-[10px] font-bold uppercase">
                    Most Popular
                  </span>
                )}
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-white">{tier.price}</span>
                {tier.price !== '$0' && <span className="text-xs text-slate-400">/mo</span>}
              </div>
              <p className="text-xs text-slate-400 mt-1">{tier.sub}</p>

              <ul className="mt-5 space-y-2.5 text-xs text-slate-200 flex-1">
                {tier.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <a
                href="#install"
                className={`mt-6 text-center rounded-xl py-2.5 text-xs font-bold transition ${
                  tier.highlight
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-white'
                }`}
              >
                Get Started Free
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Install / Early Access CTA (Real Cloudflare Pages /api/waitlist or Formspree endpoint) */}
      <section id="install" className="max-w-4xl mx-auto px-4 py-12">
        <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-950/40 border border-emerald-500/30 p-7 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 mb-2">
            <Clock className="w-4 h-4" />
            Launching on Chrome Web Store · Founding Pass ($99 Lifetime, 50 spots)
          </div>
          <h2 className="text-2xl font-bold text-white">
            Get the MarginSeed Side Panel + Founding Seller Code
          </h2>
          <p className="text-sm text-slate-400 mt-2 max-w-xl mx-auto">
            Drop your email to receive the Chrome Web Store install link and 50% off Founding Seller
            access the moment our review clears.
          </p>

          {waitlistStatus === 'success' ? (
            <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-5 py-3 text-sm font-semibold text-emerald-200">
              <CheckCircle2 className="w-4 h-4" />
              {waitlistMsg}
            </div>
          ) : (
            <form onSubmit={(e) => void handleJoinWaitlist(e)} className="mt-5 max-w-lg mx-auto space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5 text-left">
                <label htmlFor="wl-gmv" className="block">
                  <span className="block text-[11px] text-slate-400 mb-1">Monthly TikTok GMV</span>
                  <select
                    id="wl-gmv"
                    name="gmvTier"
                    value={gmvTier}
                    onChange={(e) => setGmvTier(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="<$10k/mo">Under $10k/mo</option>
                    <option value="$10k–$50k/mo">$10k – $50k/mo</option>
                    <option value="$50k–$200k/mo">$50k – $200k/mo</option>
                    <option value="$200k+/mo or Agency">$200k+/mo or Agency</option>
                  </select>
                </label>

                <label htmlFor="wl-pain" className="block">
                  <span className="block text-[11px] text-slate-400 mb-1">Biggest Profit Leak</span>
                  <select
                    id="wl-pain"
                    name="topPain"
                    value={topPain}
                    onChange={(e) => setTopPain(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="gmv_max_and_margins">GMV Max / Margin Blindness</option>
                    <option value="sample_ghosting">Free Sample Ghosting (60%+)</option>
                    <option value="settlement_reconciliation">Messy Settlement Excel P&L</option>
                    <option value="too_expensive_tools">Replacing $199+/mo Suites</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="wl-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@yourbrand.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm px-5 py-2.5 transition"
                >
                  {submitting ? 'Saving...' : 'Get Early Access'}
                </button>
              </div>

              {waitlistStatus === 'error' && (
                <div className="rounded-xl bg-amber-950/50 border border-amber-500/40 px-3.5 py-2 text-xs text-amber-200 text-left">
                  {waitlistMsg}
                </div>
              )}
            </form>
          )}
        </div>
      </section>

      <footer className="border-t border-slate-800/80 py-8 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>© 2026 MarginSeed. Independent tool for TikTok Shop sellers (not affiliated with TikTok).</span>
          <div className="flex items-center gap-4">
            <a href="/privacy.html" className="hover:text-slate-300">
              Privacy Policy
            </a>
            <a href="#calculator" className="hover:text-slate-300">
              Free Calculator
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
