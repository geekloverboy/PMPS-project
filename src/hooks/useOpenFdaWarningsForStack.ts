import { useQueries } from '@tanstack/react-query';
import { UserMedication } from '@/types';
import { fetchFdaWarnings } from '@/services/drugApiService';

export function useOpenFdaWarningsForStack(medications: UserMedication[]) {
  const generics = Array.from(
    new Set(
      medications
        .map(m => m.drug.genericName?.trim())
        .filter((g): g is string => Boolean(g))
        .map(g => g.toLowerCase())
    )
  );

  const queries = useQueries({
    queries: generics.map(genericLower => ({
      queryKey: ['openfda-warnings', genericLower],
      queryFn: async () => await fetchFdaWarnings(genericLower),
      staleTime: 24 * 60 * 60 * 1000,
      gcTime: 24 * 60 * 60 * 1000,
      enabled: true,
      retry: 1,
    })),
  });

  const warningsMap: Record<string, string[]> = {};
  for (let i = 0; i < generics.length; i++) {
    warningsMap[generics[i]] = queries[i]?.data ?? [];
  }

  return { warningsMap, isFetching: queries.some(q => q.isFetching) };
}

