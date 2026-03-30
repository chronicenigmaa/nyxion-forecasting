"use client";

import { useAuth, UserButton } from "@clerk/nextjs";
import { useEffect, useState, useCallback } from "react";
import { createApiClient, ForecastResponse, ForecastRun, MetricsSummary } from "@/lib/api";
import ForecastChart from "@/components/ForecastChart";
import MetricCard from "@/components/MetricCard";
import RunHistory from "@/components/RunHistory";
import ForecastForm from "@/components/ForecastForm";
import { Activity, BarChart3, Layers, TrendingUp } from "lucide-react";

export default function DashboardPage() {
  const { getToken, isLoaded } = useAuth();
  const [stores, setStores] = useState<{ id: string; city: string }[]>([]);
  const [families, setFamilies] = useState<{ id: number; name: string }[]>([]);
  const [summary, setSummary] = useState<MetricsSummary | null>(null);
  const [history, setHistory] = useState<ForecastRun[]>([]);
  const [activeforecast, setActiveforecast] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const api = createApiClient(() => getToken());

  const loadInitialData = useCallback(async () => {
    try {
      const [storesRes, familiesRes, summaryRes, histRes] = await Promise.all([
        api.getStores(),
        api.getFamilies(),
        api.getMetricsSummary(),
        api.getForecastHistory(),
      ]);
      setStores(storesRes.stores);
      setFamilies(familiesRes.families);
      setSummary(summaryRes);
      setHistory(histRes.runs);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    if (isLoaded) loadInitialData();
  }, [isLoaded]);

  const handleRunForecast = async (params: {
    store_id: string;
    family: string;
    horizon_days: number;
    use_promotions: boolean;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.runForecast(params);
      setActiveforecast(result);
      // Refresh history + summary
      const [summaryRes, histRes] = await Promise.all([
        api.getMetricsSummary(),
        api.getForecastHistory(),
      ]);
      setSummary(summaryRes);
      setHistory(histRes.runs);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-base)" }}>
      {/* Top nav */}
      <header
        className="flex items-center justify-between px-8 py-4 border-b"
        style={{ borderColor: "var(--border)", background: "var(--bg-surface)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "var(--accent-blue)" }}
          >
            <BarChart3 size={16} color="white" />
          </div>
          <span className="font-semibold text-sm tracking-wide" style={{ fontFamily: "Syne, sans-serif" }}>
            NYXION LABS
          </span>
          <span
            className="text-xs px-2 py-0.5 rounded-full ml-1"
            style={{ background: "rgba(59,130,246,0.15)", color: "var(--accent-blue)", border: "1px solid rgba(59,130,246,0.3)" }}
          >
            Demand Forecasting
          </span>
        </div>
        <UserButton afterSignOutUrl="/" />
      </header>

      <div className="p-8 max-w-7xl mx-auto space-y-8">
        {/* KPI row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            icon={<Activity size={18} />}
            label="Total Forecasts"
            value={summary?.total_forecasts ?? 0}
            color="blue"
          />
          <MetricCard
            icon={<TrendingUp size={18} />}
            label="Avg MAPE"
            value={summary?.avg_mape != null ? `${(summary.avg_mape).toFixed(1)}%` : "—"}
            color="cyan"
            subtitle="lower is better"
          />
          <MetricCard
            icon={<Layers size={18} />}
            label="Stores Tracked"
            value={summary?.unique_stores ?? 0}
            color="violet"
          />
          <MetricCard
            icon={<BarChart3 size={18} />}
            label="Product Families"
            value={summary?.unique_families ?? 0}
            color="green"
          />
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: form */}
          <div className="lg:col-span-1">
            <ForecastForm
              stores={stores}
              families={families}
              onSubmit={handleRunForecast}
              loading={loading}
            />
          </div>

          {/* Right: chart */}
          <div className="lg:col-span-2">
            {error && (
              <div
                className="rounded-xl p-4 text-sm mb-4"
                style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#f87171" }}
              >
                {error}
              </div>
            )}
            <ForecastChart forecast={activeforecast} loading={loading} />
          </div>
        </div>

        {/* Run history */}
        <RunHistory runs={history} />
      </div>
    </div>
  );
}
