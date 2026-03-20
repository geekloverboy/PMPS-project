import { Drug } from '@/types';
import { safeFetch, getCacheStats, clearApiCache } from './apiClient';

// === OpenFDA API ===
export async function fetchFdaWarnings(drugName: string): Promise<string[]> {
  const result = await safeFetch<string[]>(
    `https://api.fda.gov/drug/label.json?search=openfda.generic_name:"${encodeURIComponent(drugName)}"&limit=1`,
    {
      timeout: 5000,
      fallback: [],
      source: 'OpenFDA',
      cacheKey: `fda:${drugName.toLowerCase()}`,
      transform: (raw: unknown) => {
        const data = raw as Record<string, unknown>;
        const results = ((data?.results as Array<Record<string, string[]>>) ?? [])[0];
        const warnings: string[] = [];
        if (results?.warnings) warnings.push(...results.warnings.slice(0, 3));
        if (results?.adverse_reactions) warnings.push(...results.adverse_reactions.slice(0, 2));
        return warnings.slice(0, 5);
      },
    }
  );
  return result.data;
}

// NOTE: DailyMed API removed — it does not support CORS and cannot be called from browsers.

// === Unified Search ===
// IMPORTANT: PMPS core logic must be resolved via the local Indian A–Z dataset.
// This function intentionally avoids external dependencies (RxNorm, etc.).
export async function unifiedDrugSearch(
  query: string,
  localResults: Drug[]
): Promise<Drug[]> {
  void query;
  return localResults;
}

export { getCacheStats, clearApiCache };
