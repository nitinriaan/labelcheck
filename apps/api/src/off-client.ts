import type { ProductRecord } from '@truelabel/schemas';
import { mapOffProductToRecord, type OffProductPayload } from './off-mapper.js';
import type { RateLimiter } from './rate-limiter.js';

export interface OffClientOptions {
  baseUrl?: string;
  userAgent?: string;
  timeoutMs?: number;
  rateLimiter?: RateLimiter;
  fetchImpl?: typeof fetch;
}

export interface OffLookupResult {
  found: boolean;
  rateLimited?: boolean;
  product?: ProductRecord;
}

const OFF_FIELDS = [
  'code',
  'product_name',
  'product_name_en',
  'generic_name',
  'brands',
  'quantity',
  'serving_size',
  'serving_quantity',
  'categories',
  'categories_tags',
  'ingredients_text',
  'ingredients_text_en',
  'nova_group',
  'allergens_tags',
  'labels_tags',
  'states_tags',
  'completeness',
  'image_front_url',
  'image_url',
  'nutriments',
].join(',');

export class OpenFoodFactsClient {
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly timeoutMs: number;
  private readonly rateLimiter?: RateLimiter;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OffClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'https://world.openfoodfacts.org').replace(/\/$/, '');
    this.userAgent =
      options.userAgent ??
      process.env.OFF_USER_AGENT ??
      'LabelCheck/0.1.0 (https://github.com/nitinriaan/labelcheck)';
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.rateLimiter = options.rateLimiter;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async fetchProduct(barcode: string): Promise<OffLookupResult> {
    if (this.rateLimiter && !this.rateLimiter.tryConsume()) {
      return { found: false, rateLimited: true };
    }

    const url = `${this.baseUrl}/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${OFF_FIELDS}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url, {
        headers: {
          'User-Agent': this.userAgent,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (response.status === 404) {
        return { found: false };
      }

      if (!response.ok) {
        throw new Error(`Open Food Facts returned HTTP ${response.status}`);
      }

      const json = (await response.json()) as {
        status?: number;
        product?: OffProductPayload;
      };

      if (json.status !== 1 || !json.product) {
        return { found: false };
      }

      return {
        found: true,
        product: mapOffProductToRecord(barcode, json.product),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async searchProducts(
    query: string,
    limit = 8,
  ): Promise<{ products: ProductRecord[]; rateLimited?: boolean }> {
    const cleaned = query.trim();
    if (!cleaned) return { products: [] };
    if (this.rateLimiter && !this.rateLimiter.tryConsume()) {
      return { products: [], rateLimited: true };
    }

    const pageSize = Math.max(1, Math.min(20, limit));
    const url =
      `${this.baseUrl}/cgi/search.pl?search_terms=${encodeURIComponent(cleaned)}` +
      `&search_simple=1&action=process&json=1&page_size=${pageSize}` +
      `&countries_tags_en=india&fields=${OFF_FIELDS}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url, {
        headers: {
          'User-Agent': this.userAgent,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        return { products: [] };
      }

      const json = (await response.json()) as {
        products?: Array<OffProductPayload & { code?: string }>;
      };
      const items = Array.isArray(json.products) ? json.products : [];
      const mapped: ProductRecord[] = [];
      for (const raw of items) {
        const code = typeof raw.code === 'string' ? raw.code.trim() : '';
        if (!/^\d{8,14}$/.test(code)) continue;
        mapped.push(mapOffProductToRecord(code, raw));
        if (mapped.length >= pageSize) break;
      }
      return { products: mapped };
    } catch {
      return { products: [] };
    } finally {
      clearTimeout(timer);
    }
  }
}
