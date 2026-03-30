"use client";

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine,
} from "recharts";
import { ForecastResponse } from "@/lib/api";
import { format, parseISO } from "date-fns";
import { TrendingUp, AlertCircle } from "lucide-react";

interface Props {
  forecast: ForecastResponse | null;
  loading: boolean;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border)",
        borderRadius: "8px",
        padding: "10px 14px",
        fontSize: "13px",
      }}
    >
      <div style={{ color: "var(--text-muted)", marginBottom: "6px", fontSize: "11px" }}>
        {label}
      </div>
      {payload.map((p: any) => (
        <div key={p.name} style={{ color: p.color, marginBottom: "2px" }}>
          {p.name === "predicted_sales" && `Forecast: ${p.value.toFixed(0)} units`}
          {p.name === "upper_bound" && `Upper CI: ${p.value.toFixed(0)}`}
          {p.name === "lower_bound" && `Lower CI: ${p.value.toFixed(0)}`}
        </div>
      ))}
    </div>
  );
};

export default function ForecastChart({ forecast, loading }: Props) {
  if (loading) {
    return (
      <div
        className="card flex items-center justify-center"
        style={{ height: "420px" }}
      >
        <div className="text-center" style={{ color: "var(--text-muted)" }}>
          <div
            style={{
              width: "40px", height: "40px", borderRadius: "50%",
              border: "3px solid var(--border)",
              borderTopColor: "var(--accent-blue)",
              animation: "spin 0.8s linear infinite",
              margin: "0 auto 16px",
            }}
          />
          <div className="text-sm">Training XGBoost + SARIMA ensemble…</div>
          <div className="text-xs mt-1">This takes ~10–20 seconds</div>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (!forecast) {
    return (
      <div
        className="card flex flex-col items-center justify-center gap-4"
        style={{ height: "420px", color: "var(--text-muted)" }}
      >
        <div
          style={{
            width: "56px", height: "56px", borderRadius: "16px",
            background: "rgba(59,130,246,0.08)",
            border: "1px solid rgba(59,130,246,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          <TrendingUp size={24} style={{ color: "var(--accent-blue)" }} />
        </div>
        <div className="text-center">
          <div className="text-sm font-medium" style={{ color: "var(--text-secondary)" }}>
            No forecast yet
          </div>
          <div className="text-xs mt-1">Select a store and product family, then run the model</div>
        </div>
      </div>
    );
  }

  const chartData = forecast.forecast.map((p) => ({
    date: format(parseISO(p.date), "MMM d"),
    predicted_sales: p.predicted_sales,
    upper_bound: p.upper_bound,
    lower_bound: p.lower_bound,
  }));

  // Show every ~7th label to avoid crowding
  const tickInterval = Math.max(1, Math.floor(chartData.length / 8));

  return (
    <div className="card p-6 flex flex-col gap-5" style={{ minHeight: "420px" }}>
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base font-semibold" style={{ fontFamily: "Syne, sans-serif" }}>
            Store {forecast.store_id} — {forecast.family}
          </h3>
          <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {forecast.horizon_days}-day forecast · {forecast.model_used}
          </div>
        </div>
        <div className="flex gap-3">
          <Chip label="MAE" value={forecast.mae.toFixed(2)} color="cyan" />
          <Chip label="MAPE" value={`${forecast.mape.toFixed(1)}%`} color="violet" />
        </div>
      </div>

      {/* Chart */}
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="gradBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gradCI" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.12} />
              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            interval={tickInterval}
          />
          <YAxis
            tick={{ fill: "var(--text-muted)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          {/* CI band */}
          <Area
            type="monotone"
            dataKey="upper_bound"
            stroke="none"
            fill="url(#gradCI)"
            name="upper_bound"
          />
          <Area
            type="monotone"
            dataKey="lower_bound"
            stroke="none"
            fill="var(--bg-base)"
            name="lower_bound"
          />
          {/* Main forecast line */}
          <Area
            type="monotone"
            dataKey="predicted_sales"
            stroke="#3b82f6"
            strokeWidth={2}
            fill="url(#gradBlue)"
            dot={false}
            activeDot={{ r: 4, fill: "#3b82f6" }}
            name="predicted_sales"
          />
        </AreaChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="flex items-center gap-5 text-xs" style={{ color: "var(--text-muted)" }}>
        <LegendDot color="#3b82f6" label="Predicted Sales" />
        <LegendDot color="rgba(6,182,212,0.4)" label="95% Confidence Interval" />
      </div>
    </div>
  );
}

function Chip({ label, value, color }: { label: string; value: string; color: "cyan" | "violet" }) {
  const colors = {
    cyan: { bg: "rgba(6,182,212,0.1)", text: "#22d3ee", border: "rgba(6,182,212,0.25)" },
    violet: { bg: "rgba(139,92,246,0.1)", text: "#a78bfa", border: "rgba(139,92,246,0.25)" },
  };
  const c = colors[color];
  return (
    <div
      className="flex flex-col items-center px-3 py-2 rounded-lg"
      style={{ background: c.bg, border: `1px solid ${c.border}` }}
    >
      <span style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
        {label}
      </span>
      <span style={{ fontSize: "15px", fontWeight: 700, color: c.text, fontFamily: "Syne, sans-serif" }}>
        {value}
      </span>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: color }} />
      {label}
    </div>
  );
}
