import {
  DEFAULT_SETTINGS,
  createDefaultProfitInput,
  createDefaultShopProfile,
  type MarginSeedSettings,
  type ProfitCalcInput,
  type SampleRecord,
  type SettlementBatchSummary,
  type ShopProfile,
  type SkuCostItem,
} from '@marginseed/core';

export interface MarginSeedWorkspaceState {
  shopProfile: ShopProfile;
  profitInput: ProfitCalcInput;
  skus: SkuCostItem[];
  samples: SampleRecord[];
  latestSettlement: SettlementBatchSummary | null;
  settings: MarginSeedSettings;
  isDemoLoaded: boolean;
}

const STORAGE_KEY = 'marginseed_workspace_v1';

export function createEmptyWorkspaceState(): MarginSeedWorkspaceState {
  return {
    shopProfile: createDefaultShopProfile('US'),
    profitInput: createDefaultProfitInput('US'),
    skus: [],
    samples: [],
    latestSettlement: null,
    settings: { ...DEFAULT_SETTINGS },
    isDemoLoaded: false,
  };
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

export async function loadWorkspaceState(): Promise<MarginSeedWorkspaceState> {
  const fallback = createEmptyWorkspaceState();
  try {
    if (hasChromeStorage()) {
      const result = await chrome.storage.local.get(STORAGE_KEY);
      const saved = result[STORAGE_KEY] as Partial<MarginSeedWorkspaceState> | undefined;
      if (saved) {
        return {
          ...fallback,
          ...saved,
          shopProfile: { ...fallback.shopProfile, ...(saved.shopProfile ?? {}) },
          profitInput: { ...fallback.profitInput, ...(saved.profitInput ?? {}) },
          settings: { ...fallback.settings, ...(saved.settings ?? {}) },
          skus: Array.isArray(saved.skus) ? saved.skus : [],
          samples: Array.isArray(saved.samples) ? saved.samples : [],
        };
      }
      return fallback;
    }

    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<MarginSeedWorkspaceState>;
    return {
      ...fallback,
      ...saved,
      shopProfile: { ...fallback.shopProfile, ...(saved.shopProfile ?? {}) },
      profitInput: { ...fallback.profitInput, ...(saved.profitInput ?? {}) },
      settings: { ...fallback.settings, ...(saved.settings ?? {}) },
      skus: Array.isArray(saved.skus) ? saved.skus : [],
      samples: Array.isArray(saved.samples) ? saved.samples : [],
    };
  } catch {
    return fallback;
  }
}

export async function saveWorkspaceState(state: MarginSeedWorkspaceState): Promise<void> {
  try {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [STORAGE_KEY]: state });
      return;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
