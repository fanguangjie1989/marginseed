import React, { useEffect, useState } from 'react';
import {
  Calculator,
  FileSpreadsheet,
  Settings,
  Sparkles,
  Sprout,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  REGION_PRESETS,
  analyzeSettlementWorkbook,
  createDefaultProfitInput,
  createDefaultShopProfile,
  createDemoSamples,
  createDemoSettlementCsv,
  createDemoSkus,
  summarizeSampleRadar,
  type DetectedSellerPageData,
  type SampleRecord,
  type SettlementBatchSummary,
  type ShopRegion,
  type SkuCostItem,
} from '@marginseed/core';
import { ProfitGuardTab } from '../../src/components/ProfitGuardTab';
import { SampleCrmTab } from '../../src/components/SampleCrmTab';
import { SettingsTab } from '../../src/components/SettingsTab';
import { SettlementXRayTab } from '../../src/components/SettlementXRayTab';
import {
  createEmptyWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
  type MarginSeedWorkspaceState,
} from '../../src/lib/storage';

type TabKey = 'profit' | 'settlement' | 'crm' | 'settings';

export const App: React.FC = () => {
  const [workspace, setWorkspace] = useState<MarginSeedWorkspaceState | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('profit');
  const [scanning, setScanning] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string>('');

  useEffect(() => {
    void loadWorkspaceState().then(setWorkspace);
  }, []);

  const persist = (updater: (prev: MarginSeedWorkspaceState) => MarginSeedWorkspaceState) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveWorkspaceState(next);
      return next;
    });
  };

  const showToast = (msg: string) => {
    setBannerMsg(msg);
    setTimeout(() => setBannerMsg(''), 3500);
  };

  const handleLoadFullDemo = () => {
    const skus = createDemoSkus();
    const samples = createDemoSamples();
    const settlement = analyzeSettlementWorkbook(createDemoSettlementCsv(), {
      fileName: 'demo-us-nov-2026-settlement.csv',
      skus,
      samples,
      gmvMaxAdSpend: 420,
    });
    const shopProfile = createDefaultShopProfile('US');
    const demoLipMask = skus[1]; // Load the bleeding SKU into calculator or hero Serum
    const profitInput = {
      ...createDefaultProfitInput('US'),
      retailPrice: demoLipMask.retailPrice,
      cogs: demoLipMask.cogs,
      packagingCost: demoLipMask.packagingCost,
      fulfillmentCost: demoLipMask.fulfillmentCost,
      affiliateCommissionPct: demoLipMask.defaultAffiliatePct,
      sellerDiscount: 1.0,
      gmvMaxAdSpendPct: 12,
    };

    persist((prev) => ({
      ...prev,
      shopProfile,
      profitInput,
      skus,
      samples,
      latestSettlement: settlement,
      isDemoLoaded: true,
    }));
    showToast('Loaded US Demo Shop: 4 SKUs, 9 Creator Samples & 30d Settlement P&L!');
  };

  const handleSwitchRegion = (region: ShopRegion) => {
    const preset = REGION_PRESETS[region];
    persist((prev) => ({
      ...prev,
      shopProfile: {
        ...prev.shopProfile,
        region,
        currency: preset.currency,
        defaultReferralFeePct: preset.referralFeePct,
        defaultReturnShipCost: preset.defaultReturnShipLoss,
        defaultSampleShipCost: preset.defaultSampleShipCost,
        includeVatOnUkFees: region === 'UK',
      },
      profitInput: {
        ...prev.profitInput,
        region,
        currency: preset.currency,
        referralFeePct: preset.referralFeePct,
        fulfillmentCost: preset.fbtBaseFulfillment,
        returnShippingLoss: preset.defaultReturnShipLoss,
      },
    }));
  };

  const handleScanSellerPage = async () => {
    if (!workspace) return;
    if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
      showToast('Open a TikTok Seller Center tab in Chrome to scan live DOM.');
      return;
    }

    setScanning(true);
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id || !tab.url) {
        showToast('No active browser tab found.');
        return;
      }
      const isTikTokSeller =
        /https:\/\/(seller-us|seller-uk|seller|affiliate-us|affiliate)\.tiktok\.com/i.test(tab.url);
      if (!isTikTokSeller) {
        showToast('Switch to a TikTok Seller Center or Affiliate Center tab first, or click Demo.');
        return;
      }

      const response = (await chrome.tabs.sendMessage(tab.id, {
        type: 'SCAN_TIKTOK_SELLER_PAGE',
      })) as { ok: boolean; data?: DetectedSellerPageData; error?: string };

      if (!response?.ok || !response.data) {
        showToast(response?.error || 'Could not read Seller Center DOM. Refresh the tab and retry.');
        return;
      }

      const data = response.data;
      let capturedCreators = 0;

      persist((prev) => {
        let nextProfit = { ...prev.profitInput };
        if (data.retailPrice && data.retailPrice > 0) {
          nextProfit.retailPrice = data.retailPrice;
        }
        if (data.commissionPct && data.commissionPct > 0) {
          nextProfit.affiliateCommissionPct = data.commissionPct;
        }

        const existingHandles = new Set(prev.samples.map((s) => s.creatorHandle.toLowerCase()));
        const defaultSku = prev.skus[0];
        const newRecords: SampleRecord[] = [];
        for (const c of data.detectedCreators) {
          if (existingHandles.has(c.creatorHandle.toLowerCase())) continue;
          existingHandles.add(c.creatorHandle.toLowerCase());
          capturedCreators += 1;
          newRecords.push({
            id: `smp-dom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            creatorHandle: c.creatorHandle,
            creatorProfileUrl: `https://www.tiktok.com/${c.creatorHandle}`,
            followers: c.followers,
            l30dGmv: c.l30dGmv,
            samplePostRatePct: c.samplePostRatePct,
            isRepeatRequest: Boolean(c.isRepeatRequest),
            isBlacklisted: false,
            skuId: defaultSku?.skuId ?? 'CAPTURED-SKU',
            skuName: c.skuName || defaultSku?.productName || data.productName || 'TikTok Product',
            quantity: 1,
            sampleUnitCogs: defaultSku?.cogs ?? prev.profitInput.cogs,
            sampleShippingCost: prev.shopProfile.defaultSampleShipCost,
            flatFeePaid: 0,
            commissionRatePct: data.commissionPct ?? defaultSku?.defaultAffiliatePct ?? 15,
            stage: c.stageHint ?? 'pending',
            requestedAt: new Date().toISOString(),
            deliveredAt: c.stageHint === 'delivered' ? new Date().toISOString() : undefined,
            extensionGranted: false,
            followUpCount: 0,
            attributedUnits: 0,
            attributedGmv: 0,
            notes: `Captured read-only from ${data.pageType}.`,
          });
        }

        return {
          ...prev,
          profitInput: nextProfit,
          samples: [...newRecords, ...prev.samples],
        };
      });

      if (capturedCreators > 0) {
        setActiveTab('crm');
        showToast(`Captured ${capturedCreators} creator(s) from Seller Center (read-only)!`);
      } else if (data.retailPrice || data.commissionPct) {
        setActiveTab('profit');
        showToast(
          `Synced product metrics (${data.retailPrice ? `$${data.retailPrice}` : ''}${
            data.commissionPct ? ` · ${data.commissionPct}% comm` : ''
          })!`,
        );
      } else {
        showToast('Scanned page, no new creators or prices detected. Try Sample Requests CSV!');
      }
    } catch {
      showToast('Refresh your TikTok Seller Center tab once so MarginSeed can attach read-only.');
    } finally {
      setScanning(false);
    }
  };

  if (!workspace) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-xs">
        Loading MarginSeed...
      </div>
    );
  }

  const radar = summarizeSampleRadar(workspace.samples, workspace.shopProfile, workspace.skus);
  const urgentCount = radar.overdueCount + radar.dueSoonCount;

  const shouldShowReviewNudge =
    !workspace.settings.reviewPromptDismissed &&
    (workspace.settings.settlementRunsCount >= 2 || workspace.settings.followUpsCopiedCount >= 3);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 bg-slate-950/95 backdrop-blur border-b border-slate-800/90 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-sm shadow-emerald-500/20 shrink-0">
              <Sprout className="w-4 h-4 text-slate-950" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold tracking-tight text-white">MarginSeed</h1>
                <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 text-[9px] font-bold text-emerald-300 uppercase">
                  Zero-Ban
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">
                TikTok Shop Profit Guard & Sample CRM
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLoadFullDemo}
            title="Load full US TikTok Shop demo dataset"
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition"
          >
            <Sparkles className="w-3 h-3" />
            Demo
          </button>
        </div>

        {/* 4-Tab Navigation */}
        <nav className="mt-2.5 grid grid-cols-4 gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          {(
            [
              ['profit', 'Profit', Calculator, 0],
              ['settlement', 'X-Ray', FileSpreadsheet, workspace.latestSettlement?.bleedingSkuCount ?? 0],
              ['crm', 'Samples', Users, urgentCount],
              ['settings', 'Setup', Settings, 0],
            ] as const
          ).map(([key, label, Icon, badge]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`relative flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                activeTab === key
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {badge > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                    activeTab === key
                      ? 'bg-slate-950 text-emerald-300'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {bannerMsg && (
          <div className="mt-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1.5 text-[11px] text-emerald-200">
            {bannerMsg}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 px-3 pt-3">
        {activeTab === 'profit' && (
          <ProfitGuardTab
            input={workspace.profitInput}
            skus={workspace.skus}
            onChangeInput={(next) => persist((p) => ({ ...p, profitInput: next }))}
            onSwitchRegion={handleSwitchRegion}
            onSaveSku={(sku) =>
              persist((p) => ({
                ...p,
                skus: [sku, ...p.skus.filter((s) => s.skuId.toLowerCase() !== sku.skuId.toLowerCase())],
              }))
            }
            onScanSellerPage={handleScanSellerPage}
            scanning={scanning}
          />
        )}

        {activeTab === 'settlement' && (
          <SettlementXRayTab
            shop={workspace.shopProfile}
            skus={workspace.skus}
            samples={workspace.samples}
            settlement={workspace.latestSettlement}
            savedMapping={workspace.settings.savedSettlementMapping}
            onUpdateSettlement={(summary: SettlementBatchSummary) =>
              persist((p) => ({
                ...p,
                latestSettlement: summary,
                settings: {
                  ...p.settings,
                  settlementRunsCount: p.settings.settlementRunsCount + 1,
                },
              }))
            }
            onSaveCustomMapping={(mapping) =>
              persist((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  savedSettlementMapping: mapping,
                },
              }))
            }
            onUpsertSkuCogs={(skuId, productName, cogs, retailPrice) =>
              persist((p) => {
                const newSku: SkuCostItem = {
                  skuId,
                  productName,
                  retailPrice,
                  cogs,
                  packagingCost: 0.75,
                  fulfillmentMode: 'FBT',
                  fulfillmentCost: REGION_PRESETS[p.shopProfile.region].fbtBaseFulfillment,
                  defaultAffiliatePct: 15,
                  updatedAt: new Date().toISOString(),
                };
                return {
                  ...p,
                  skus: [
                    newSku,
                    ...p.skus.filter((s) => s.skuId.toLowerCase() !== skuId.toLowerCase()),
                  ],
                };
              })
            }
          />
        )}

        {activeTab === 'crm' && (
          <SampleCrmTab
            shop={workspace.shopProfile}
            skus={workspace.skus}
            samples={workspace.samples}
            settings={workspace.settings}
            onChangeSamples={(next) => persist((p) => ({ ...p, samples: next }))}
            onScanSellerPage={handleScanSellerPage}
            onFollowUpCopied={() =>
              persist((p) => ({
                ...p,
                settings: {
                  ...p.settings,
                  followUpsCopiedCount: p.settings.followUpsCopiedCount + 1,
                },
              }))
            }
            scanning={scanning}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            workspace={workspace}
            onUpdateSettings={(next) => persist((p) => ({ ...p, settings: next }))}
            onUpdateShop={(next) => persist((p) => ({ ...p, shopProfile: next }))}
            onDeleteSku={(skuId) =>
              persist((p) => ({
                ...p,
                skus: p.skus.filter((s) => s.skuId !== skuId),
              }))
            }
            onImportBackup={(restored) => {
              setWorkspace(restored);
              void saveWorkspaceState(restored);
            }}
            onResetEmpty={() => {
              const empty = createEmptyWorkspaceState();
              setWorkspace(empty);
              void saveWorkspaceState(empty);
              showToast('Workspace cleared.');
            }}
          />
        )}

        {/* Value-timed non-intrusive 5-star review nudge */}
        {shouldShowReviewNudge && (
          <div className="mb-4 rounded-xl bg-amber-500/10 border border-amber-400/30 p-2.5 flex items-center justify-between gap-2 text-[11px] text-amber-100">
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Saved your margin or caught a ghosting creator? A 5-star review helps!</span>
            </div>
            <button
              type="button"
              onClick={() =>
                persist((p) => ({
                  ...p,
                  settings: { ...p.settings, reviewPromptDismissed: true },
                }))
              }
              aria-label="Dismiss review banner"
              className="text-amber-300/70 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
