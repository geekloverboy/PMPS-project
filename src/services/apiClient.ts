/**
 * Centralized API Client
 * Unified fetch wrapper with error handling, timeouts, and response normalization
 */

export interface ApiResponse<T> {
  data: T;
  ok: boolean;
  source: string;
  cached: boolean;
}

export interface NormalizedDrug {
  name: string;
  brandNames: string[];
  warnings: string[];
  interactions: string[];
  metadata: Record<string, unknown>;
}

// === Cache Layer ===
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const CACHE_DURATION = 24 * 60 * 60 * 1000;
const cache = new Map<string, CacheEntry<unknown>>();

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > CACHE_DURATION) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCache<T>(key: string, data: T): void {
  cache.set(key, { data, timestamp: Date.now() });
}

export function getCacheStats() {
  return { entries: cache.size };
}

export function clearApiCache() {
  cache.clear();
}

// === Unified Fetch Wrapper ===
export async function safeFetch<T>(
  url: string,
  options: {
    timeout?: number;
    fallback: T;
    source: string;
    cacheKey?: string;
    transform?: (raw: unknown) => T;
  }
): Promise<ApiResponse<T>> {
  const { timeout = 5000, fallback, source, cacheKey, transform } = options;

  // Check cache first
  if (cacheKey) {
    const cached = getCached<T>(cacheKey);
    if (cached !== null) {
      return { data: cached, ok: true, source, cached: true };
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) {
      console.warn(`[API:${source}] HTTP ${res.status} for ${url}`);
      return { data: fallback, ok: false, source, cached: false };
    }

    const raw = await res.json();
    const data = transform ? transform(raw) : (raw as T);

    // Cache successful response
    if (cacheKey) {
      setCache(cacheKey, data);
    }

    return { data, ok: true, source, cached: false };
  } catch (e: unknown) {
    const isTimeout = e instanceof DOMException && e.name === 'AbortError';
    console.warn(
      `[API:${source}] ${isTimeout ? 'Timeout' : 'Error'}: ${e instanceof Error ? e.message : 'Unknown'}`
    );
    return { data: fallback, ok: false, source, cached: false };
  }
}
