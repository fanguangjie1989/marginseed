import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  ScanSearch,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  REGION_PRESETS,
  calculateUnitProfit,
  type ProfitCalcInput,
  type ShopRegion,
  type SkuCostItem,
} from '@marginseed/core';

interface ProfitGuardTabProps {
  input: ProfitCalcInput;
  skus: SkuCostItem[];
  onChangeInput: (next: ProfitCalcInput) => void;
  onSwitchRegion: (region: ShopRegion) => void;
  onSaveSku: (sku: SkuCostItem) => void;
  onScanSellerPage: () => Promise<void>;
  scanning: boolean;
}

function NumberField({
  fieldId,
  label,
  value,
  onChange,
  prefix,
  suffix,
  step = '0.01',
}: {
  fieldId: string;
  label: string;
  value: number;
  onChange: (val: number) => void;
  prefix?: string;
  suffix?: string;
  step?: string;
}) {
  return (
    <label htmlFor={fieldId} className="block">
      <span className="block text-[11px] font-medium text-slate-400 mb-1">{label}</span>
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-2.5 text-xs text-slate-400 pointer-events-none">
            {prefix}
          </span>
        )}
        <input
          id={fieldId}
          name={fieldId}
          type="number"
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => {
            const parsed = Number.parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className={`w-full rounded-lg bg-slate-900/90 border border-slate-700/80 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-400/80 ${
            prefix ? 'pl-6' : 'pl-2.5'
          } ${suffix ? 'pr-6' : 'pr-2.5'}`}
        />
        {suffix && (
          <span className="absolute right-2.5 text-xs text-slate-400 pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}

export const ProfitGuardTab: React.FC<ProfitGuardTabProps> = ({
  input,
  skus,
  onChangeInput,
  onSwitchRegion,
  onSaveSku,
  onScanSellerPage,
  scanning,
}) => {
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');
  const [showSaveSku, setShowSaveSku] = useState(false);
  const [skuCode, setSkuCode] = useState('');
  const [skuName, setSkuName] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const preset = REGION_PRESETS[input.region];
  const sym = preset.currencySymbol;
  const result = calculateUnitProfit(input);

  const update = <K extends keyof ProfitCalcInput>(key: K, val: ProfitCalcInput[K]) => {
    onChangeInput({ ...input, [key]: val });
  };

  const handleLoadSku = (skuId: string) => {
    setSelectedSkuId(skuId);
    const found = skus.find((s) => s.skuId === skuId);
    if (!found) return;
    setSkuCode(found.skuId);
    setSkuName(found.productName);
    onChangeInput({
      ...input,
      retailPrice: found.retailPrice,
      cogs: found.cogs,
      packagingCost: found.packagingCost,
      fulfillmentCost: found.fulfillmentCost,
      affiliateCommissionPct: found.defaultAffiliatePct,
      referralFeePct: found.referralFeePctOverride ?? preset.referralFeePct,
    });
  };

  const handleSaveCurrentSku = () => {
    const cleanId = skuCode.trim() || `SKU-${Date.now().toString().slice(-4)}`;
    const cleanName = skuName.trim() || cleanId;
    onSaveSku({
      skuId: cleanId,
      productName: cleanName,
      retailPrice: input.retailPrice,
      cogs: input.cogs,
      packagingCost: input.packagingCost,
      fulfillmentMode:
        Math.abs(input.fulfillmentCost - preset.fbtBaseFulfillment) < 0.05 ? 'FBT' : 'SELF_3PL',
      fulfillmentCost: input.fulfillmentCost,
      referralFeePctOverride:
        input.referralFeePct !== preset.referralFeePct ? input.referralFeePct : undefined,
      defaultAffiliatePct: input.affiliateCommissionPct,
      updatedAt: new Date().toISOString(),
    });
    setSelectedSkuId(cleanId);
    setShowSaveSku(false);
    setSavedNotice(`Saved ${cleanId} to SKU Library`);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const statusStyles =
    result.status === 'bleeding'
      ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
      : result.status === 'thin'
        ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200';

  const fmtMoney = (n: number) => `${n < 0 ? '-' : ''}${sym}${Math.abs(n).toFixed(2)}`;

  const totalCostBarBase = Math.max(0.01, result.netSalesPrice);
  const stackSegments = [
    { label: 'COGS+Pkg', val: input.cogs + input.packagingCost, color: 'bg-sky-500' },
    { label: 'Platform', val: result.referralFee + result.transactionFee, color: 'bg-indigo-500' },
    { label: 'Affiliate', val: result.affiliateCommission, color: 'bg-fuchsia-500' },
    { label: 'Ship/FBT', val: Math.max(0, result.totalLogisticsCost), color: 'bg-amber-500' },
    {
      label: 'Ret+Smpl+Ads',
      val: result.expectedReturnLossPerUnit + result.sampleAmortizationPerUnit + result.adSpendPerUnit,
      color: 'bg-rose-500',
    },
    { label: 'Net', val: Math.max(0, result.finalNetProfitAffiliate), color: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-3 pb-4">
      {/* Top Region & Quick SKU bar */}
      <div className="flex items-center gap-2">
        <div className="inline-flex rounded-lg bg-slate-900 border border-slate-700/80 p-0.5">
          {(['US', 'UK'] as ShopRegion[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onSwitchRegion(r)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                input.region === r
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {r === 'US' ? 'US (6%)' : 'UK (9%)'}
            </button>
          ))}
        </div>

        <select
          id="pg-load-sku"
          name="selectedSkuId"
          aria-label="Load saved SKU"
          value={selectedSkuId}
          onChange={(e) => handleLoadSku(e.target.value)}
          className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-700/80 px-2 py-1.5 text-[11px] text-slate-200 focus:outline-none focus:border-emerald-400"
        >
          <option value="">Load saved SKU ({skus.length})...</option>
          {skus.map((sku) => (
            <option key={sku.skuId} value={sku.skuId}>
              {sku.skuId} · {sym}
              {sku.retailPrice.toFixed(2)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void onScanSellerPage()}
          disabled={scanning}
          title="Read active TikTok Seller Center product price & commission"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-100 disabled:opacity-50"
        >
          <ScanSearch className="w-3.5 h-3.5 text-emerald-400" />
          {scanning ? '...' : 'Scan'}
        </button>
      </div>

      {/* Hero Margin Guard Banner */}
      <div className={`rounded-xl border p-3 ${statusStyles}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide opacity-90">
              {result.status === 'bleeding' ? (
                <ShieldAlert className="w-3.5 h-3.5" />
              ) : result.status === 'thin' ? (
                <AlertTriangle className="w-3.5 h-3.5" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              {result.status === 'bleeding'
                ? 'Bleeding Margin Alert'
                : result.status === 'thin'
                  ? 'Thin Margin Caution'
                  : 'Healthy Affiliate + Ad Margin'}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-white">
                {fmtMoney(result.finalNetProfitAffiliate)}
              </span>
              <span className="text-xs font-semibold">
                / unit ({result.finalNetMarginAffiliatePct.toFixed(1)}%)
              </span>
            </div>
            <div className="text-[11px] opacity-85 mt-0.5">
              Blended shop view ({input.affiliateOrderSharePct}% aff share):{' '}
              <strong className="text-white">
                {fmtMoney(result.finalNetProfitBlended)} ({result.finalNetMarginBlendedPct.toFixed(1)}%)
              </strong>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] uppercase opacity-75">Pre-Ad Profit</div>
            <div className="text-sm font-bold text-white">
              {fmtMoney(result.preAdNetProfitAffiliate)}
            </div>
            <div className="text-[10px] opacity-80">
              ({result.preAdMarginAffiliatePct.toFixed(1)}%)
            </div>
          </div>
        </div>

        {/* Visual Unit Cost Stack Bar */}
        <div className="mt-2.5 h-2 w-full rounded-full bg-slate-950/60 overflow-hidden flex">
          {stackSegments.map((seg) => {
            const pct = Math.max(0, (seg.val / totalCostBarBase) * 100);
            if (pct <= 0.4) return null;
            return (
              <div
                key={seg.label}
                style={{ width: `${Math.min(100, pct)}%` }}
                title={`${seg.label}: ${fmtMoney(seg.val)} (${pct.toFixed(1)}%)`}
                className={`${seg.color} h-full`}
              />
            );
          })}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-2.5 gap-y-1 text-[10px] text-slate-300">
          {stackSegments.map((seg) => (
            <span key={seg.label} className="inline-flex items-center gap-1">
              <span className={`w-1.5 h-1.5 rounded-full ${seg.color}`} />
              {seg.label} {fmtMoney(seg.val)}
            </span>
          ))}
        </div>
      </div>

      {/* GMV Max & Safe Affiliate Guardrails */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            Max Safe Affiliate Comm
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-lg font-bold ${
                input.affiliateCommissionPct > result.maxSafeAffiliatePctForTarget
                  ? 'text-rose-400'
                  : 'text-emerald-400'
              }`}
            >
              {result.maxSafeAffiliatePctForTarget.toFixed(1)}%
            </span>
            <span className="text-[10px] text-slate-400">
              (BE: {result.breakEvenAffiliatePct.toFixed(1)}%)
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Protects your {input.targetNetMarginPct}% target margin
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
          <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-400">
            <TrendingUp className="w-3 h-3 text-emerald-400" />
            GMV Max Safe Target ROI
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-white">
              {result.recommendedGmvMaxRoiRange
                ? `${result.recommendedGmvMaxRoiRange.min}x – ${result.recommendedGmvMaxRoiRange.max}x`
                : 'Unprofitable'}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Aff+Ad BE ROI: {result.breakEvenBlendedRoi ? `${result.breakEvenBlendedRoi}x` : 'N/A'} ·
            Ad BE: {result.breakEvenAdRoas ? `${result.breakEvenAdRoas}x` : 'N/A'}
          </div>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div className="rounded-xl bg-rose-950/35 border border-rose-500/30 p-2.5 space-y-1">
          {result.warnings.map((w, i) => (
            <div key={i} className="text-[11px] text-rose-200 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* Inputs Grid */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-200">Pricing, Costs & Fee Stack</h3>
          <button
            type="button"
            onClick={() => update('fulfillmentCost', preset.fbtBaseFulfillment)}
            className="text-[10px] text-emerald-400 hover:underline"
          >
            Reset FBT ({sym}
            {preset.fbtBaseFulfillment})
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <NumberField
            fieldId="pg-retail-price"
            label="Retail Price"
            value={input.retailPrice}
            prefix={sym}
            onChange={(v) => update('retailPrice', v)}
          />
          <NumberField
            fieldId="pg-seller-discount"
            label="Seller Voucher"
            value={input.sellerDiscount}
            prefix={sym}
            onChange={(v) => update('sellerDiscount', v)}
          />
          <NumberField
            fieldId="pg-cogs"
            label="Product COGS"
            value={input.cogs}
            prefix={sym}
            onChange={(v) => update('cogs', v)}
          />
          <NumberField
            fieldId="pg-fulfillment"
            label="FBT / Ship Cost"
            value={input.fulfillmentCost}
            prefix={sym}
            onChange={(v) => update('fulfillmentCost', v)}
          />
          <NumberField
            fieldId="pg-buyer-ship"
            label="Buyer Paid Ship"
            value={input.buyerPaidShipping}
            prefix={sym}
            onChange={(v) => update('buyerPaidShipping', v)}
          />
          <NumberField
            fieldId="pg-packaging"
            label="Packaging"
            value={input.packagingCost}
            prefix={sym}
            onChange={(v) => update('packagingCost', v)}
          />
          <NumberField
            fieldId="pg-referral-pct"
            label="Referral Fee"
            value={input.referralFeePct}
            suffix="%"
            step="0.5"
            onChange={(v) => update('referralFeePct', v)}
          />
          <NumberField
            fieldId="pg-affiliate-pct"
            label="Affiliate Comm"
            value={input.affiliateCommissionPct}
            suffix="%"
            step="1"
            onChange={(v) => update('affiliateCommissionPct', v)}
          />
          <NumberField
            fieldId="pg-gmv-max-pct"
            label="GMV Max Ad %"
            value={input.gmvMaxAdSpendPct}
            suffix="%"
            step="1"
            onChange={(v) => update('gmvMaxAdSpendPct', v)}
          />
          <NumberField
            fieldId="pg-return-pct"
            label="Return Rate"
            value={input.returnRatePct}
            suffix="%"
            step="0.5"
            onChange={(v) => update('returnRatePct', v)}
          />
          <NumberField
            fieldId="pg-sample-unit"
            label="Sample / Unit"
            value={input.sampleCostPerUnit}
            prefix={sym}
            onChange={(v) => update('sampleCostPerUnit', v)}
          />
          <NumberField
            fieldId="pg-target-margin"
            label="Target Margin"
            value={input.targetNetMarginPct}
            suffix="%"
            step="1"
            onChange={(v) => update('targetNetMarginPct', v)}
          />
        </div>

        {/* Exact Hidden Fee Detail Line */}
        <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-1.5 text-[11px] text-slate-400">
          <div>
            Referral Base: <span className="text-slate-200">{fmtMoney(result.referralFeeBase)}</span>
          </div>
          <div>
            Referral Fee: <span className="text-slate-200">{fmtMoney(result.referralFee)}</span>
          </div>
          <div>
            Refund Admin (20% cap):{' '}
            <span className="text-slate-200">{fmtMoney(result.refundAdminFeePerReturn)}</span>
          </div>
          <div>
            Expected Return Drag:{' '}
            <span className="text-slate-200">{fmtMoney(result.expectedReturnLossPerUnit)}</span>
          </div>
        </div>
      </div>

      {/* Save SKU inline drawer */}
      <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-2.5">
        {!showSaveSku ? (
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              {savedNotice || 'Save SKU COGS for Settlement X-Ray & Sample Break-Even'}
            </span>
            <button
              type="button"
              onClick={() => setShowSaveSku(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
            >
              <Plus className="w-3.5 h-3.5" />
              Save SKU
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                id="pg-save-sku-id"
                name="skuId"
                type="text"
                placeholder="Seller SKU ID (e.g. GLW-SERUM)"
                value={skuCode}
                onChange={(e) => setSkuCode(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
              <input
                id="pg-save-sku-name"
                name="skuName"
                type="text"
                placeholder="Product Name"
                value={skuName}
                onChange={(e) => setSkuName(e.target.value)}
                className="rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSaveSku(false)}
                className="px-2.5 py-1 rounded-lg text-[11px] text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveCurrentSku}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-semibold"
              >
                <Download className="w-3 h-3" />
                Save to Library
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
