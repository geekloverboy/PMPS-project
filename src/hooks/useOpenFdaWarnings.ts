import { useQuery } from '@tanstack/react-query';
import { fetchFdaWarnings } from '@/services/drugApiService';

export function useOpenFdaWarnings(
  genericName?: string,
  options?: {
    // When false, the query is not executed (but remains cached for later).
    enabled?: boolean;
  },
) {
  const normalized = genericName?.trim();
  const enabled = options?.enabled ?? true;

  return useQuery({
    queryKey: ['openfda-warnings', normalized?.toLowerCase()],
    queryFn: async () => {
      if (!normalized) return [];
      return await fetchFdaWarnings(normalized);
    },
    enabled: Boolean(normalized) && enabled,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
}

