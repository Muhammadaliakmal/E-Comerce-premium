/**
 * The app's single TanStack Query client (Article II: server state is TanStack Query). One
 * shared client backs the browser; on the server a throwaway is returned per render because no
 * queries run there — the catalog/product routes fetch via `clientLoader` + `HydrateFallback`,
 * so data fetching is client-only until Stage 13 adds SSR streaming.
 */
import { QueryClient } from '@tanstack/react-query';

function makeClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}

let browserClient: QueryClient | undefined;

export function getQueryClient(): QueryClient {
  if (typeof document === 'undefined') return makeClient();
  if (!browserClient) browserClient = makeClient();
  return browserClient;
}
