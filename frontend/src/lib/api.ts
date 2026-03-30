/**
 * api.ts — typed fetch wrapper that injects the Clerk JWT
 * Use this on the client side inside components.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL!;

async function apiFetch<T>(
  path: string,
  getToken: () => Promise<string | null>,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "API error");
  }
  return res.json();
}

// ── Typed API functions ────────────────────────────────────────────────────────

export interface ForecastPoint {
  date: string;
  predicted_sales: number;
  lower_bound: number;
  upper_bound: number;
}

export interface ForecastResponse {
  forecast_id: string;
  store_id: string;
  family: string;
  generated_at: string;
  model_used: string;
  mae: number;
  mape: number;
  horizon_days: number;
  forecast: ForecastPoint[];
}

export interface ForecastRun {
  id: string;
  store_id: string;
  family: string;
  model_used: string;
  mae: number;
  mape: number;
  horizon_days: number;
  created_at: string;
}

export interface MetricsSummary {
  total_forecasts: number;
  avg_mape: number | null;
  avg_mae: number | null;
  unique_stores: number;
  unique_families: number;
}

export const createApiClient = (getToken: () => Promise<string | null>) => ({
  getStores: () =>
    apiFetch<{ stores: { id: string; city: string; state: string }[] }>(
      "/api/stores", getToken
    ),

  getFamilies: () =>
    apiFetch<{ families: { id: number; name: string }[] }>(
      "/api/families", getToken
    ),

  runForecast: (body: {
    store_id: string;
    family: string;
    horizon_days: number;
    use_promotions: boolean;
  }) =>
    apiFetch<ForecastResponse>("/api/forecast", getToken, {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getForecastHistory: () =>
    apiFetch<{ runs: ForecastRun[] }>("/api/forecasts/history", getToken),

  getMetricsSummary: () =>
    apiFetch<MetricsSummary>("/api/metrics/summary", getToken),
});
