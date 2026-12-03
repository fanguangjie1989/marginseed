import React, { useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Clock,
  Copy,
  Download,
  FileCheck2,
  Flame,
  MessageSquareText,
  Plus,
  ScanSearch,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  REGION_PRESETS,
  buildAICopilotPrompt,
  computeCreatorRoi,
  createDemoAffiliateOrdersCsv,
  evaluateSampleApproval,
  getSampleCountdown,
  importAffiliateOrdersFile,
  importSampleRequestsFile,
  summarizeSampleRadar,
  type FollowUpStageKey,
  type MarginSeedSettings,
  type OutreachDraft,
  type SampleRecord,
  type SampleStage,
  type ShopProfile,
  type SkuCostItem,
} from '@marginseed/core';
import { generateSmartOutreachDraft } from '../lib/aiCopilot';
import { buildSampleCrmCsv, downloadTextFile } from '../lib/exporter';

interface SampleCrmTabProps {
  shop: ShopProfile;
  skus: SkuCostItem[];
  samples: SampleRecord[];
  settings: MarginSeedSettings;
  onChangeSamples: (next: SampleRecord[]) => void;
  onScanSellerPage: () => Promise<void>;
  onFollowUpCopied: () => void;
  scanning: boolean;
}

type CrmFilter = 'all' | 'urgent' | 'pending' | 'posted' | 'blacklist';

const STAGE_OPTIONS: Array<{ value: SampleStage; label: string }> = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered (14d Clock)' },
  { value: 'posted', label: 'Posted' },
  { value: 'ghosted', label: 'Ghosted' },
  { value: 'rejected', label: 'Rejected' },
];

export const SampleCrmTab: React.FC<SampleCrmTabProps> = ({
  shop,
  skus,
  samples,
  settings,
  onChangeSamples,
  onScanSellerPage,
  onFollowUpCopied,
  scanning,
}) => {
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const ordersInputRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState<CrmFilter>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [importNotice, setImportNotice] = useState('');

  // Quick Add Sample form
  const [newHandle, setNewHandle] = useState('');
  const [newSkuId, setNewSkuId] = useState(skus[0]?.skuId ?? '');
  const [newSpr, setNewSpr] = useState('72');
  const [newL30dGmv, setNewL30dGmv] = useState('3500');
  const [newStage, setNewStage] = useState<SampleStage>('pending');

  // AI Copilot drawer state
  const [activeDraftSampleId, setActiveDraftSampleId] = useState<string | null>(null);
  const [draftStageKey, setDraftStageKey] = useState<FollowUpStageKey>('day7_hook_nudge');
  const [draftResult, setDraftResult] = useState<OutreachDraft | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string>('');

  const sym = REGION_PRESETS[shop.region].currencySymbol;
  const fmt = (n: number) => `${n < 0 ? '-' : ''}${sym}${Math.abs(n).toFixed(2)}`;
  const skuMap = useMemo(() => new Map(skus.map((s) => [s.skuId.toLowerCase(), s])), [skus]);

  const radar = useMemo(() => summarizeSampleRadar(samples, shop, skus), [samples, shop, skus]);

  const filteredSamples = useMemo(() => {
    return samples.filter((s) => {
      const clock = getSampleCountdown(s);
      if (filter === 'urgent') {
        return clock.urgency === 'overdue' || clock.urgency === 'due_soon' || s.stage === 'ghosted';
      }
      if (filter === 'pending') return s.stage === 'pending';
      if (filter === 'posted') return s.stage === 'posted';
      if (filter === 'blacklist') return s.isBlacklisted;
      return true;
    });
  }, [samples, filter]);

  const updateSample = (id: string, patch: Partial<SampleRecord>) => {
    onChangeSamples(
      samples.map((s) => {
        if (s.id !== id) return s;
        const merged = { ...s, ...patch };
        if (patch.stage === 'delivered' && !merged.deliveredAt) {
          merged.deliveredAt = new Date().toISOString();
        }
        if (patch.stage === 'posted' && !merged.postedAt) {
          merged.postedAt = new Date().toISOString();
        }
        return merged;
      }),
    );
  };

  const handleImportSampleCsv = async (file: File) => {
    const data = file.name.toLowerCase().endsWith('.csv')
      ? await file.text()
      : await file.arrayBuffer();
    const { merged, addedCount, updatedCount } = importSampleRequestsFile(data, samples, skus, shop);
    onChangeSamples(merged);
    setImportNotice(`Samples synced: +${addedCount} new, ${updatedCount} updated.`);
    setTimeout(() => setImportNotice(''), 4000);
  };

  const handleImportAffiliateOrders = async (source: File | string) => {
    const data =
      typeof source === 'string'
        ? source
        : source.name.toLowerCase().endsWith('.csv')
          ? await source.text()
          : await source.arrayBuffer();
    const res = importAffiliateOrdersFile(data, samples, skus);
    onChangeSamples(res.merged);
    setImportNotice(
      `Attributed ${res.matchedOrders} order(s) across ${res.matchedCreators} creator(s)` +
        (res.promotedToPostedCount > 0 ? ` · ${res.promotedToPostedCount} moved to Posted` : '') +
        (res.skippedCancelledOrders > 0 ? ` · ${res.skippedCancelledOrders} cancelled/refunded skipped` : ''),
    );
    setTimeout(() => setImportNotice(''), 5000);
  };

  const handleCreateSample = () => {
    const cleanHandle = newHandle.trim();
    if (!cleanHandle) return;
    const handle = cleanHandle.startsWith('@') ? cleanHandle : `@${cleanHandle}`;
    const matchedSku = skuMap.get(newSkuId.toLowerCase()) ?? skus[0];
    const nowIso = new Date().toISOString();

    const record: SampleRecord = {
      id: `smp-${Date.now()}`,
      creatorHandle: handle,
      creatorProfileUrl: `https://www.tiktok.com/${handle}`,
      followers: null,
      l30dGmv: Number.parseFloat(newL30dGmv) || null,
      samplePostRatePct: Number.parseFloat(newSpr) || null,
      isRepeatRequest: samples.some(
        (s) => s.creatorHandle.toLowerCase() === handle.toLowerCase(),
      ),
      isBlacklisted: samples.some(
        (s) => s.creatorHandle.toLowerCase() === handle.toLowerCase() && s.isBlacklisted,
      ),
      skuId: matchedSku?.skuId ?? 'CUSTOM-SKU',
      skuName: matchedSku?.productName ?? 'Sample Product',
      quantity: 1,
      sampleUnitCogs: matchedSku?.cogs ?? 6.5,
      sampleShippingCost: shop.defaultSampleShipCost,
      flatFeePaid: 0,
      commissionRatePct: matchedSku?.defaultAffiliatePct ?? 15,
      stage: newStage,
      requestedAt: nowIso,
      deliveredAt: newStage === 'delivered' ? nowIso : undefined,
      extensionGranted: false,
      followUpCount: 0,
      attributedUnits: 0,
      attributedGmv: 0,
      notes: '',
    };
    onChangeSamples([record, ...samples]);
    setNewHandle('');
    setShowAddForm(false);
  };

  const openCopilotForSample = async (sample: SampleRecord) => {
    const clock = getSampleCountdown(sample);
    const defaultStage: FollowUpStageKey =
      sample.stage === 'posted'
        ? 'post_video_scale'
        : clock.urgency === 'overdue' || clock.urgency === 'due_soon'
          ? 'day12_spr_warning'
          : (clock.daysSinceDelivery ?? 0) <= 2
            ? 'day1_unboxing'
            : 'day7_hook_nudge';

    setActiveDraftSampleId(sample.id);
    setDraftStageKey(defaultStage);
    setDraftLoading(true);
    try {
      const draft = await generateSmartOutreachDraft(
        sample,
        defaultStage,
        settings,
        clock.daysRemaining,
      );
      setDraftResult(draft);
    } finally {
      setDraftLoading(false);
    }
  };

  const regenerateDraft = async (sample: SampleRecord, stageKey: FollowUpStageKey) => {
    const clock = getSampleCountdown(sample);
    setDraftStageKey(stageKey);
    setDraftLoading(true);
    try {
      const draft = await generateSmartOutreachDraft(
        sample,
        stageKey,
        settings,
        clock.daysRemaining,
      );
      setDraftResult(draft);
    } finally {
      setDraftLoading(false);
    }
  };

  const copyToClipboard = async (text: string, key: string, sampleForLog?: SampleRecord) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 1800);
      if (sampleForLog) {
        updateSample(sampleForLog.id, {
          followUpCount: sampleForLog.followUpCount + 1,
          lastFollowUpAt: new Date().toISOString(),
        });
        onFollowUpCopied();
      }
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="space-y-3 pb-4">
      {/* 14-Day Accountability & Cash-at-Risk Radar */}
      <div className="grid grid-cols-4 gap-1.5">
        <div className="rounded-lg bg-rose-950/45 border border-rose-500/35 p-2 text-center">
          <div className="text-base font-bold text-rose-300">
            {radar.overdueCount + radar.ghostedCount}
          </div>
          <div className="text-[9px] uppercase text-rose-200/80">Overdue</div>
        </div>
        <div className="rounded-lg bg-amber-950/45 border border-amber-500/35 p-2 text-center">
          <div className="text-base font-bold text-amber-300">{radar.dueSoonCount}</div>
          <div className="text-[9px] uppercase text-amber-200/80">Due ≤72h</div>
        </div>
        <div className="rounded-lg bg-sky-950/45 border border-sky-500/35 p-2 text-center">
          <div className="text-base font-bold text-sky-300">{radar.pendingCount}</div>
          <div className="text-[9px] uppercase text-sky-200/80">To Review</div>
        </div>
        <div className="rounded-lg bg-slate-900 border border-slate-700 p-2 text-center">
          <div className="text-sm font-bold text-amber-300 font-mono">
            {fmt(radar.atRiskSampleCash)}
          </div>
          <div className="text-[9px] uppercase text-slate-400">At Risk</div>
        </div>
      </div>

      {/* Portfolio ROI Summary Bar */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3 py-2 flex items-center justify-between text-[11px]">
        <div>
          <span className="text-slate-400">Post Rate: </span>
          <strong className="text-white">{radar.postRatePct}%</strong>
          <span className="text-slate-600 mx-1.5">|</span>
          <span className="text-slate-400">Samples Spent: </span>
          <strong className="text-slate-200">{fmt(radar.totalSampleSpend)}</strong>
        </div>
        <div>
          <span className="text-slate-400">Net ROI: </span>
          <strong
            className={
              radar.totalTrueCreatorNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }
          >
            {fmt(radar.totalTrueCreatorNetProfit)}
          </strong>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => void onScanSellerPage()}
          disabled={scanning}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] px-2.5 py-1.5"
        >
          <ScanSearch className="w-3.5 h-3.5" />
          {scanning ? 'Scanning...' : 'Scan Tab'}
        </button>

        <input
          id="sample-requests-csv-upload"
          name="sampleRequestsCsv"
          ref={csvInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportSampleCsv(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => csvInputRef.current?.click()}
          title="Import TikTok Seller Center Sample Requests CSV/XLSX"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] px-2 py-1.5"
        >
          <Upload className="w-3.5 h-3.5" />
          Samples CSV
        </button>

        <input
          id="affiliate-orders-csv-upload"
          name="affiliateOrdersCsv"
          ref={ordersInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleImportAffiliateOrders(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => ordersInputRef.current?.click()}
          title="Import Affiliate Orders CSV/XLSX to auto-calculate True Creator Net Profit"
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 text-[11px] font-medium px-2 py-1.5"
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          Sync Orders
        </button>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] px-2 py-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              'marginseed-sample-crm.csv',
              buildSampleCrmCsv(samples, shop, skus),
              'text/csv;charset=utf-8',
            )
          }
          className="ml-auto inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[11px] px-2 py-1.5"
        >
          <Download className="w-3 h-3" />
          CSV
        </button>
      </div>

      {/* Quick Demo Order Attribution Shortcut when demo creators are loaded */}
      {samples.some((s) => s.creatorHandle === '@chloe.dailyfinds' && s.stage === 'delivered') && (
        <div className="rounded-lg bg-indigo-950/35 border border-indigo-500/30 px-2.5 py-1.5 text-[10px] text-indigo-200 flex items-center justify-between gap-2">
          <span>Test 1-click Affiliate Orders CSV auto-attribution on demo creators:</span>
          <button
            type="button"
            onClick={() => void handleImportAffiliateOrders(createDemoAffiliateOrdersCsv())}
            className="shrink-0 rounded bg-indigo-500 hover:bg-indigo-400 text-white font-semibold px-2 py-0.5 text-[10px]"
          >
            Demo Sync Orders
          </button>
        </div>
      )}

      {importNotice && (
        <div className="rounded-lg bg-emerald-950/50 border border-emerald-500/40 px-2.5 py-1.5 text-[11px] text-emerald-200">
          {importNotice}
        </div>
      )}

      {/* Manual Quick Add Form */}
      {showAddForm && (
        <div className="rounded-xl bg-slate-900 border border-slate-700 p-2.5 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              id="crm-new-handle"
              name="newHandle"
              type="text"
              placeholder="@creator.handle"
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <select
              id="crm-new-sku"
              name="newSkuId"
              value={newSkuId}
              onChange={(e) => setNewSkuId(e.target.value)}
              className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-white"
            >
              {skus.length === 0 && <option value="CUSTOM-SKU">Default SKU</option>}
              {skus.map((s) => (
                <option key={s.skuId} value={s.skuId}>
                  {s.skuId}
                </option>
              ))}
            </select>
            <input
              id="crm-new-spr"
              name="newSpr"
              type="number"
              placeholder="SPR % (e.g. 75)"
              value={newSpr}
              onChange={(e) => setNewSpr(e.target.value)}
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
            <input
              id="crm-new-gmv"
              name="newL30dGmv"
              type="number"
              placeholder="L30D GMV ($)"
              value={newL30dGmv}
              onChange={(e) => setNewL30dGmv(e.target.value)}
              className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <select
              id="crm-new-stage"
              name="newStage"
              value={newStage}
              onChange={(e) => setNewStage(e.target.value as SampleStage)}
              className="rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 text-[11px] text-slate-200"
            >
              {STAGE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCreateSample}
              className="rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs px-3 py-1"
            >
              Save Creator
            </button>
          </div>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
        {(
          [
            ['all', `All (${samples.length})`],
            ['urgent', `14d Urgent (${radar.overdueCount + radar.dueSoonCount + radar.ghostedCount})`],
            ['pending', `Go/No-Go (${radar.pendingCount})`],
            ['posted', `Posted ROI (${radar.postedCount})`],
            ['blacklist', 'Blacklist'],
          ] as Array<[CrmFilter, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold border transition ${
              filter === key
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Zero-Ban Compliance Pill */}
      <div className="rounded-lg bg-emerald-950/30 border border-emerald-500/25 px-2.5 py-1.5 text-[10px] text-emerald-200/90 flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>
          <strong>Zero-Ban Mode:</strong> Read-only capture & copy-to-send drafts. Never auto-clicks
          or spams TikTok Seller Center.
        </span>
      </div>

      {/* Creator Sample Cards */}
      <div className="space-y-2">
        {filteredSamples.length === 0 && (
          <div className="rounded-xl bg-slate-900/60 border border-slate-800 p-4 text-center text-xs text-slate-400">
            No creators match this filter. Click <strong>Demo</strong> in header or{' '}
            <strong>Import CSV</strong>.
          </div>
        )}

        {filteredSamples.map((sample) => {
          const sku = skuMap.get(sample.skuId.toLowerCase());
          const evaluation = evaluateSampleApproval(sample, shop, sku);
          const clock = getSampleCountdown(sample);
          const roi = computeCreatorRoi(sample, shop, sku);
          const isDraftOpen = activeDraftSampleId === sample.id;

          const gradeBadge =
            evaluation.grade === 'A'
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
              : evaluation.grade === 'B'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/40';

          return (
            <div
              key={sample.id}
              className={`rounded-xl border p-2.5 space-y-2 ${
                sample.isBlacklisted
                  ? 'bg-rose-950/25 border-rose-500/40'
                  : clock.urgency === 'overdue'
                    ? 'bg-rose-950/20 border-rose-500/35'
                    : clock.urgency === 'due_soon'
                      ? 'bg-amber-950/20 border-amber-500/35'
                      : 'bg-slate-900/80 border-slate-800'
              }`}
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-white">{sample.creatorHandle}</span>
                    {sample.isBlacklisted && (
                      <span className="rounded bg-rose-500/30 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 uppercase">
                        Blacklisted
                      </span>
                    )}
                    {sample.isRepeatRequest && (
                      <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                        Repeat Req
                      </span>
                    )}
                    {sample.stage === 'pending' && (
                      <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${gradeBadge}`}>
                        Grade {evaluation.grade} · {evaluation.verdict}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    {sample.skuName} · {sample.commissionRatePct}% comm · Sample cost{' '}
                    {fmt(evaluation.totalSampleOutlay)}
                  </div>
                </div>

                {/* Stage selector */}
                <select
                  id={`stage-${sample.id}`}
                  name={`stage_${sample.id}`}
                  aria-label={`Stage for ${sample.creatorHandle}`}
                  value={sample.stage}
                  onChange={(e) => updateSample(sample.id, { stage: e.target.value as SampleStage })}
                  className="shrink-0 rounded-md bg-slate-950 border border-slate-700 px-1.5 py-1 text-[10px] text-slate-200"
                >
                  {STAGE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Creator vetting / countdown / ROI metrics strip */}
              <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
                <span>
                  SPR:{' '}
                  <strong
                    className={
                      (sample.samplePostRatePct ?? 50) < 35
                        ? 'text-rose-400'
                        : (sample.samplePostRatePct ?? 0) >= 75
                          ? 'text-emerald-400'
                          : 'text-slate-200'
                    }
                  >
                    {sample.samplePostRatePct != null ? `${sample.samplePostRatePct}%` : 'N/A'}
                  </strong>
                </span>
                <span>
                  L30D GMV:{' '}
                  <strong>
                    {sample.l30dGmv != null ? `${sym}${sample.l30dGmv.toLocaleString()}` : 'N/A'}
                  </strong>
                </span>
                <span>
                  BE:{' '}
                  <strong className="text-sky-300">
                    {evaluation.breakEvenUnits != null
                      ? `${evaluation.breakEvenUnits} unit(s)`
                      : 'Neg Margin!'}
                  </strong>
                </span>
              </div>

              {/* 14-day countdown pill */}
              {clock.isActiveClock && (
                <div
                  className={`rounded-lg px-2 py-1.5 text-[10px] flex items-center justify-between gap-2 ${
                    clock.urgency === 'overdue'
                      ? 'bg-rose-500/20 text-rose-200'
                      : clock.urgency === 'due_soon'
                        ? 'bg-amber-500/20 text-amber-200'
                        : 'bg-slate-800/80 text-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Clock className="w-3 h-3 shrink-0" />
                    {clock.daysRemaining != null && clock.daysRemaining <= 0
                      ? `OVERDUE by ${Math.abs(clock.daysRemaining)}d`
                      : `${clock.daysRemaining}d left (Due ${clock.deadlineDate})`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSample(sample.id, { extensionGranted: !sample.extensionGranted })
                    }
                    className="underline text-[10px] opacity-90 hover:opacity-100 shrink-0"
                  >
                    {sample.extensionGranted ? '21d Ext Active' : '+7d Ext'}
                  </button>
                </div>
              )}

              {/* Posted True ROI editor */}
              {sample.stage === 'posted' && (
                <div className="rounded-lg bg-slate-950/80 border border-slate-800 p-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <label htmlFor={`units-${sample.id}`} className="text-slate-400">
                      Units:
                    </label>
                    <input
                      id={`units-${sample.id}`}
                      name={`units_${sample.id}`}
                      type="number"
                      min={0}
                      value={sample.attributedUnits}
                      onChange={(e) => {
                        const units = Math.max(0, Number.parseInt(e.target.value, 10) || 0);
                        const price = sku?.retailPrice ?? 29.99;
                        updateSample(sample.id, {
                          attributedUnits: units,
                          attributedGmv: Math.round(units * price * 100) / 100,
                        });
                      }}
                      className="w-12 rounded bg-slate-900 border border-slate-700 px-1 py-0.5 text-white text-center"
                    />
                    <span className="text-slate-400">GMV {fmt(roi.attributedGmv)}</span>
                  </div>
                  <div className="text-right">
                    <span
                      className={`text-[11px] font-bold font-mono ${
                        roi.trueNetProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      True Net: {fmt(roi.trueNetProfit)}
                    </span>
                    <span className="ml-1.5 text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-200">
                      {roi.tier === 'cash_cow'
                        ? 'Cash Cow'
                        : roi.tier === 'break_even'
                          ? 'Break-Even'
                          : 'Loss'}
                    </span>
                  </div>
                </div>
              )}

              {/* Pending Approval recommendation note */}
              {sample.stage === 'pending' && evaluation.reasons.length > 0 && (
                <div className="text-[10px] text-slate-300 bg-slate-950/60 rounded-lg px-2 py-1.5">
                  {evaluation.reasons.slice(0, 2).join(' · ')}
                </div>
              )}

              {/* Bottom Action Buttons */}
              <div className="flex items-center justify-between gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    isDraftOpen
                      ? setActiveDraftSampleId(null)
                      : void openCopilotForSample(sample)
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 px-2.5 py-1 text-[10px] font-semibold text-indigo-200"
                >
                  <MessageSquareText className="w-3 h-3" />
                  {isDraftOpen ? 'Hide DM Draft' : 'Draft Follow-Up DM'}
                </button>

                <div className="flex items-center gap-1.5">
                  {sample.stage === 'delivered' && clock.urgency === 'overdue' && (
                    <button
                      type="button"
                      onClick={() => updateSample(sample.id, { stage: 'ghosted' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-2 py-1 text-[10px] font-semibold text-rose-200"
                    >
                      <Flame className="w-3 h-3" />
                      Mark Ghosted
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateSample(sample.id, { isBlacklisted: !sample.isBlacklisted })
                    }
                    title="Toggle creator blacklist"
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] border ${
                      sample.isBlacklisted
                        ? 'bg-rose-500/25 border-rose-400/50 text-rose-200'
                        : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-rose-300'
                    }`}
                  >
                    <Ban className="w-3 h-3" />
                    {sample.isBlacklisted ? 'Unblock' : 'Blacklist'}
                  </button>
                </div>
              </div>

              {/* Human-in-the-Loop AI Follow-Up Drawer */}
              {isDraftOpen && (
                <div className="mt-2 pt-2 border-t border-slate-800 space-y-2">
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        ['day1_unboxing', 'Day 1 Check-In'],
                        ['day7_hook_nudge', 'Day 7 + 3 Hooks'],
                        ['day12_spr_warning', 'Day 12 SPR Policy'],
                        ['post_video_scale', 'Scale Winner'],
                      ] as Array<[FollowUpStageKey, string]>
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => void regenerateDraft(sample, k)}
                        className={`rounded px-2 py-0.5 text-[10px] font-medium border ${
                          draftStageKey === k
                            ? 'bg-indigo-500 text-white border-indigo-400'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {draftLoading ? (
                    <div className="text-[11px] text-slate-400 py-2">Crafting DM draft...</div>
                  ) : draftResult ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>{draftResult.title}</span>
                        <span className="uppercase font-mono text-emerald-400">
                          {draftResult.engineUsed}
                        </span>
                      </div>
                      <textarea
                        id={`draft-msg-${sample.id}`}
                        name={`draft_msg_${sample.id}`}
                        rows={5}
                        value={draftResult.message}
                        onChange={(e) =>
                          setDraftResult({ ...draftResult, message: e.target.value })
                        }
                        className="w-full rounded-lg bg-slate-950 border border-slate-700 p-2 text-[11px] text-slate-100 leading-relaxed focus:outline-none focus:border-emerald-400"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(draftResult.message, `dm-${sample.id}`, sample)
                          }
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px] py-1.5"
                        >
                          {copiedKey === `dm-${sample.id}` ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Copied! Paste in TikTok DM
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy DM & Log Follow-Up
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void copyToClipboard(
                              buildAICopilotPrompt(
                                sample,
                                draftStageKey,
                                settings.brandName,
                                settings.brandVoice,
                                clock.daysRemaining,
                              ),
                              `prompt-${sample.id}`,
                            )
                          }
                          className="rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2 py-1.5 text-[10px] text-slate-200"
                        >
                          {copiedKey === `prompt-${sample.id}` ? 'Copied!' : 'Prompt ($0)'}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
