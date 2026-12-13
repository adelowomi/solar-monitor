import { QueryClient } from "@tanstack/react-query";

const RETRY_LIMIT = 1;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { refetchIntervalInBackground: false, retry: RETRY_LIMIT },
    },
  });
}
