import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type {
  AIEngineMode,
  MarginSeedSettings,
  ShopProfile,
  SkuCostItem,
} from '@marginseed/core';
import { detectChromeNanoStatus } from '../lib/aiCopilot';
import { downloadTextFile } from '../lib/exporter';
import type { MarginSeedWorkspaceState } from '../lib/storage';

interface SettingsTabProps {
  workspace: MarginSeedWorkspaceState;
  onUpdateSettings: (next: MarginSeedSettings) => void;
  onUpdateShop: (next: ShopProfile) => void;
  onDeleteSku: (skuId: string) => void;
  onImportBackup: (state: MarginSeedWorkspaceState) => void;
  onResetEmpty: () => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  workspace,
  onUpdateSettings,
  onUpdateShop,
  onDeleteSku,
  onImportBackup,
  onResetEmpty,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [nanoStatus, setNanoStatus] = useState<'checking' | 'available' | 'downloadable' | 'unavailable'>('checking');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    void detectChromeNanoStatus().then(setNanoStatus);
  }, []);

  const handleRestoreBackup = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as MarginSeedWorkspaceState;
      if (!parsed.shopProfile || !Array.isArray(parsed.skus) || !Array.isArray(parsed.samples)) {
        throw new Error('Invalid MarginSeed backup JSON format.');
      }
      onImportBackup(parsed);
      setStatusMsg('Workspace backup restored cleanly!');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  return (
    <div className="space-y-3 pb-4">
      {/* Privacy & Compliance Card */}
      <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/30 p-3 flex items-start gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-[11px] text-emerald-100/90 space-y-1">
          <div className="font-semibold text-white">Local-First Privacy & Zero-Ban Guarantee</div>
          <p className="text-emerald-200/80">
            Your COGS, Settlement XLSX files, and Creator Blacklist stay 100% inside your local
            Chrome storage. MarginSeed never auto-clicks Seller Center or auto-spams creators.
          </p>
        </div>
      </div>

      {/* Brand & AI Copilot Tier */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-white">DM Copilot Engine ($0 Local First)</h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
            Chrome Nano: {nanoStatus}
          </span>
        </div>

        <label htmlFor="set-brand-name" className="block">
          <span className="block text-[11px] text-slate-400 mb-1">Brand Name (used in DMs)</span>
          <input
            id="set-brand-name"
            name="brandName"
            type="text"
            value={workspace.settings.brandName}
            onChange={(e) =>
              onUpdateSettings({ ...workspace.settings, brandName: e.target.value })
            }
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label htmlFor="set-ai-mode" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">Engine Mode</span>
            <select
              id="set-ai-mode"
              name="aiMode"
              value={workspace.settings.aiMode}
              onChange={(e) =>
                onUpdateSettings({
                  ...workspace.settings,
                  aiMode: e.target.value as AIEngineMode,
                })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-white"
            >
              <option value="auto">Auto (Nano → BYOK → Template)</option>
              <option value="template-only">Local Templates Only ($0)</option>
              <option value="chrome-nano">Chrome Gemini Nano ($0)</option>
              <option value="byok-gemini">BYOK Gemini Flash-Lite</option>
              <option value="byok-openai">BYOK OpenAI gpt-4o-mini</option>
            </select>
          </label>

          <label htmlFor="set-brand-voice" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">DM Voice Tone</span>
            <select
              id="set-brand-voice"
              name="brandVoice"
              value={workspace.settings.brandVoice}
              onChange={(e) =>
                onUpdateSettings({
                  ...workspace.settings,
                  brandVoice: e.target.value as MarginSeedSettings['brandVoice'],
                })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1.5 text-xs text-white"
            >
              <option value="friendly_founder">Friendly Founder</option>
              <option value="concise_ops">Concise Ops</option>
              <option value="high_energy">High-Energy Creator</option>
            </select>
          </label>
        </div>

        {(workspace.settings.aiMode === 'byok-gemini' || workspace.settings.aiMode === 'auto') && (
          <label htmlFor="set-gemini-key" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">
              Optional BYOK Gemini API Key (stored locally)
            </span>
            <input
              id="set-gemini-key"
              name="geminiApiKey"
              type="password"
              placeholder="AIza..."
              value={workspace.settings.geminiApiKey}
              onChange={(e) =>
                onUpdateSettings({ ...workspace.settings, geminiApiKey: e.target.value })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
        )}

        {workspace.settings.aiMode === 'byok-openai' && (
          <label htmlFor="set-openai-key" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">
              BYOK OpenAI API Key (stored locally)
            </span>
            <input
              id="set-openai-key"
              name="openaiApiKey"
              type="password"
              placeholder="sk-..."
              value={workspace.settings.openaiApiKey}
              onChange={(e) =>
                onUpdateSettings({ ...workspace.settings, openaiApiKey: e.target.value })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
        )}
      </div>

      {/* Shop Defaults */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2">
        <h3 className="text-xs font-semibold text-white">Default Sample & Return Assumptions</h3>
        <div className="grid grid-cols-2 gap-2">
          <label htmlFor="set-sample-ship" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">Avg Sample Ship Cost</span>
            <input
              id="set-sample-ship"
              name="defaultSampleShipCost"
              type="number"
              step="0.1"
              value={workspace.shopProfile.defaultSampleShipCost}
              onChange={(e) =>
                onUpdateShop({
                  ...workspace.shopProfile,
                  defaultSampleShipCost: Number.parseFloat(e.target.value) || 0,
                })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
          <label htmlFor="set-return-rate" className="block">
            <span className="block text-[11px] text-slate-400 mb-1">Default Return Rate %</span>
            <input
              id="set-return-rate"
              name="defaultReturnRatePct"
              type="number"
              step="0.5"
              value={workspace.shopProfile.defaultReturnRatePct}
              onChange={(e) =>
                onUpdateShop({
                  ...workspace.shopProfile,
                  defaultReturnRatePct: Number.parseFloat(e.target.value) || 0,
                })
              }
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1.5 text-xs text-white"
            />
          </label>
        </div>
      </div>

      {/* Saved SKU Library */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2">
        <h3 className="text-xs font-semibold text-white">
          Saved SKU Cost Library ({workspace.skus.length})
        </h3>
        {workspace.skus.length === 0 ? (
          <p className="text-[11px] text-slate-400">
            No SKUs saved yet. Save SKUs in Profit Guard or click Demo.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {workspace.skus.map((sku: SkuCostItem) => (
              <div
                key={sku.skuId}
                className="flex items-center justify-between rounded-lg bg-slate-950/70 border border-slate-800 px-2.5 py-1.5 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-200 truncate">{sku.skuId}</div>
                  <div className="text-[10px] text-slate-400">
                    COGS {sku.cogs.toFixed(2)} · Ship {sku.fulfillmentCost.toFixed(2)} · Aff{' '}
                    {sku.defaultAffiliatePct}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteSku(sku.skuId)}
                  aria-label={`Delete ${sku.skuId}`}
                  className="text-slate-500 hover:text-rose-400 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Backup & Restore */}
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 space-y-2">
        <h3 className="text-xs font-semibold text-white">Backup & Workspace Data</h3>
        <input
          id="set-backup-file"
          name="backupFile"
          ref={backupInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleRestoreBackup(f);
            e.target.value = '';
          }}
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `marginseed-backup-${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(workspace, null, 2),
                'application/json',
              )
            }
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 py-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 py-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            Restore JSON
          </button>
          <button
            type="button"
            onClick={onResetEmpty}
            className="inline-flex items-center justify-center rounded-lg bg-rose-950/60 hover:bg-rose-900/60 border border-rose-500/40 text-xs text-rose-200 px-2.5 py-1.5"
          >
            Clear
          </button>
        </div>
        {statusMsg && (
          <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  );
};
