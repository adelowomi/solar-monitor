export interface ApiConfig {
  baseUrl: string;
  apiKey: string;
}

export function readApiConfig(): ApiConfig | null {
  const baseUrl = import.meta.env.VITE_SUNHOUSE_API_BASE as string | undefined;
  const apiKey = import.meta.env.VITE_SUNHOUSE_API_KEY as string | undefined;
  if (!baseUrl || !apiKey) return null;
  return { baseUrl: baseUrl.replace(/\/$/, ""), apiKey };
}
