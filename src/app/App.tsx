import { useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { configureApiClient } from "../shared/api/configureApiClient";
import { createQueryClient } from "../shared/api/queryClient";
import { readApiConfig } from "../shared/env";
import type { ApiConfig } from "../shared/env";
import { ConfigMissing } from "./ConfigMissing";
import { routes } from "./routes";

const environmentConfig = readApiConfig();
if (environmentConfig) configureApiClient(environmentConfig);

interface AppProps {
  apiConfig?: ApiConfig | null;
}

export function App({ apiConfig = environmentConfig }: AppProps) {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(() => createBrowserRouter(routes));

  if (!apiConfig) return <ConfigMissing />;

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
