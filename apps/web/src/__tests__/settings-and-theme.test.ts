import type { ProductApiResponse } from '@truelabel/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OFFLINE_CACHE_KEY, OfflineProductCache } from '../lib/offline-cache.js';
import { resolvePublicSupabaseEnv } from '../lib/public-env.js';
import {
  getThemePreference,
  initTheme,
  saveTheme,
  subscribeToSystemTheme,
  THEME_STORAGE_KEY,
} from '../lib/theme.js';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key) {
      return store.get(key) ?? null;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key) {
      store.delete(key);
    },
    setItem(key, value) {
      store.set(key, value);
    },
  };
}

function installBrowserStubs(prefersDark = false) {
  const storage = createMemoryStorage();
  const classes = new Set<string>();
  const metaAttrs = new Map<string, string>();
  let listener: (() => void) | undefined;

  const mql = {
    matches: prefersDark,
    addEventListener: vi.fn((_ev: string, cb: () => void) => {
      listener = cb;
    }),
    removeEventListener: vi.fn(),
  };

  const docElement = {
    classList: {
      toggle: (cls: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(cls)) classes.delete(cls);
          else classes.add(cls);
        } else if (force) {
          classes.add(cls);
        } else {
          classes.delete(cls);
        }
      },
      contains: (cls: string) => classes.has(cls),
    },
    dataset: {} as Record<string, string>,
    style: { colorScheme: '' },
  };

  vi.stubGlobal('window', {
    localStorage: storage,
    matchMedia: vi.fn().mockReturnValue(mql),
  });
  vi.stubGlobal('document', {
    documentElement: docElement,
    querySelector: () => ({
      setAttribute: (k: string, v: string) => metaAttrs.set(k, v),
    }),
  });

  return {
    storage,
    docElement,
    metaAttrs,
    mql,
    triggerSystemChange: (dark: boolean) => {
      mql.matches = dark;
      listener?.();
    },
  };
}

function makeMinimalProduct(barcode = '8901000000001'): ProductApiResponse {
  return {
    product: {
      barcode,
      name: '100% Wholegrain Rolled Oats',
      brand: 'LabelCheck Fixture',
      category: 'breakfast cereals',
      scoringCategory: 'general',
      isBeverage: false,
      isPlainWater: false,
      quantityText: null,
      servingSizeG: 40,
      ingredientsText: '100% Wholegrain Rolled Oats',
      nutritionPer100g: {
        energyKcal: 374,
        fatG: 7.4,
        saturatedFatG: 1.3,
        sugarsG: 1.1,
        sodiumMg: 4,
        fiberG: 10,
        proteinG: 13,
      },
      nutritionPerServing: null,
      fruitVegNutPct: 0,
      novaGroup: 1,
      claimsOnPack: [],
      allergens: [],
      imageUrl: null,
      source: 'verified',
      dataQuality: 'verified',
    },
    score: {
      status: 'ok',
      missingFields: [],
      nutriScore: { points: -5, negative: 3, positive: 8, grade: 'A' },
      stars: { base: 4.5, adjusted: 4.5, adjustments: [] },
      trafficLights: {
        fat: { value: 7.4, level: 'yellow' },
        saturatedFat: { value: 1.3, level: 'green' },
        sugars: { value: 1.1, level: 'green' },
        salt: { value: 0.01, level: 'green' },
      },
      nova: { group: 1, source: 'estimated', triggers: [] },
      pros: [],
      cons: [],
      dataQuality: 'verified',
      methodVersion: '2017-v1.0.0',
    },
    claims: { checkedClaims: [], flags: [], passedChecks: [] },
    ingredientSummary: {
      totalIngredients: 1,
      matchedAdditives: [],
      highConcernAdditives: [],
      sugarWarnings: [],
      fatWarnings: [],
      allergens: [],
    },
    attribution: { source: 'verified', credit: 'Fixture' },
    cached: true,
  };
}

describe('P2 #11 unit tests: theme, offline cache clear, and public Supabase env', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('defaults to system, persists light/dark/system, and updates DOM attributes', () => {
    const { storage, docElement, metaAttrs } = installBrowserStubs(true);

    expect(getThemePreference()).toBe('system');
    expect(initTheme()).toBe('dark');
    expect(docElement.classList.contains('dark')).toBe(true);
    expect(docElement.dataset.theme).toBe('dark');
    expect(metaAttrs.get('content')).toBe('#0A0D0C');

    expect(saveTheme('light')).toBe('light');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(docElement.classList.contains('dark')).toBe(false);
    expect(docElement.dataset.theme).toBe('light');
    expect(metaAttrs.get('content')).toBe('#F7F7F5');

    expect(saveTheme('dark')).toBe('dark');
    expect(docElement.classList.contains('dark')).toBe(true);
  });

  it('responds to system theme changes only when preference is system', () => {
    const { docElement, mql, triggerSystemChange } = installBrowserStubs(false);
    const onChange = vi.fn();
    const unsub = subscribeToSystemTheme(onChange);

    saveTheme('light');
    triggerSystemChange(true);
    expect(onChange).not.toHaveBeenCalled();

    saveTheme('system');
    triggerSystemChange(true);
    expect(onChange).toHaveBeenCalledWith('dark');
    expect(docElement.classList.contains('dark')).toBe(true);

    unsub();
    expect(mql.removeEventListener).toHaveBeenCalled();
  });

  it('OfflineProductCache.clear wipes only cached products without deleting unrelated keys', () => {
    const storage = createMemoryStorage();
    storage.setItem('labelcheck:theme:v1', 'dark');
    const cache = new OfflineProductCache(storage);
    cache.put(makeMinimalProduct('8901000000001'));
    cache.put(makeMinimalProduct('8901000000002'));
    expect(cache.list()).toHaveLength(2);

    cache.clear();
    expect(cache.list()).toHaveLength(0);
    expect(storage.getItem(OFFLINE_CACHE_KEY)).toBeNull();
    expect(storage.getItem('labelcheck:theme:v1')).toBe('dark');
  });

  it('resolvePublicSupabaseEnv strips /rest/v1/, falls back to SUPABASE_*, and rejects sb_secret_', () => {
    expect(
      resolvePublicSupabaseEnv({
        SUPABASE_URL: 'https://proj.supabase.co/rest/v1/',
        SUPABASE_ANON_KEY: 'sb_publishable_ok',
      }),
    ).toEqual({
      url: 'https://proj.supabase.co',
      anonKey: 'sb_publishable_ok',
    });

    expect(
      resolvePublicSupabaseEnv({
        VITE_SUPABASE_URL: 'https://vite.supabase.co/',
        SUPABASE_URL: 'https://fallback.supabase.co',
        SUPABASE_ANON_KEY: 'sb_secret_MUST_NEVER_BE_EXPOSED',
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_service_role',
      }),
    ).toEqual({
      url: 'https://vite.supabase.co',
      anonKey: '',
    });

    expect(
      resolvePublicSupabaseEnv({
        SUPABASE_URL: 'https://proj.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_only',
      }),
    ).toEqual({
      url: 'https://proj.supabase.co',
      anonKey: '',
    });
  });
});
