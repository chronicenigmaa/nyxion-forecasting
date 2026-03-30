"use client";

import { useState } from "react";
import { Play, Settings2 } from "lucide-react";

interface Props {
  stores: { id: string; city: string }[];
  families: { id: number; name: string }[];
  onSubmit: (params: {
    store_id: string;
    family: string;
    horizon_days: number;
    use_promotions: boolean;
  }) => void;
  loading: boolean;
}

export default function ForecastForm({ stores, families, onSubmit, loading }: Props) {
  const [storeId, setStoreId] = useState("");
  const [family, setFamily] = useState("");
  const [horizon, setHorizon] = useState(30);
  const [usePromo, setUsePromo] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !family) return;
    onSubmit({ store_id: storeId, family, horizon_days: horizon, use_promotions: usePromo });
  };

  const selectStyle: React.CSSProperties = {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border)",
    borderRadius: "8px",
    color: "var(--text-primary)",
    padding: "10px 12px",
    fontSize: "14px",
    outline: "none",
    appearance: "none",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "11px",
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "var(--text-muted)",
    marginBottom: "6px",
    display: "block",
  };

  return (
    <div className="card p-6 h-full flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Settings2 size={16} style={{ color: "var(--accent-blue)" }} />
        <h2 className="text-sm font-semibold" style={{ fontFamily: "Syne, sans-serif" }}>
          Run Forecast
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5 flex-1">
        {/* Store */}
        <div>
          <label style={labelStyle}>Store</label>
          <div style={{ position: "relative" }}>
            <select value={storeId} onChange={(e) => setStoreId(e.target.value)} style={selectStyle} required>
              <option value="">Select store…</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  Store {s.id} — {s.city}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Family */}
        <div>
          <label style={labelStyle}>Product Family</label>
          <select value={family} onChange={(e) => setFamily(e.target.value)} style={selectStyle} required>
            <option value="">Select family…</option>
            {families.map((f) => (
              <option key={f.id} value={f.name}>
                {f.name}
              </option>
            ))}
          </select>
        </div>

        {/* Horizon */}
        <div>
          <label style={labelStyle}>
            Forecast Horizon —{" "}
            <span style={{ color: "var(--accent-cyan)" }}>{horizon} days</span>
          </label>
          <input
            type="range"
            min={7}
            max={90}
            step={7}
            value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
            style={{ width: "100%", accentColor: "var(--accent-blue)" }}
          />
          <div className="flex justify-between text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            <span>7d</span><span>30d</span><span>60d</span><span>90d</span>
          </div>
        </div>

        {/* Promotions toggle */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm" style={{ color: "var(--text-primary)" }}>Use Promotions</div>
            <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>Include onpromotion feature</div>
          </div>
          <button
            type="button"
            onClick={() => setUsePromo((p) => !p)}
            style={{
              width: "44px",
              height: "24px",
              borderRadius: "12px",
              border: "none",
              cursor: "pointer",
              background: usePromo ? "var(--accent-blue)" : "var(--border)",
              position: "relative",
              transition: "background 0.2s",
            }}
          >
            <span
              style={{
                position: "absolute",
                top: "3px",
                left: usePromo ? "22px" : "3px",
                width: "18px",
                height: "18px",
                borderRadius: "50%",
                background: "white",
                transition: "left 0.2s",
              }}
            />
          </button>
        </div>

        {/* Model info */}
        <div
          className="rounded-lg p-3 text-xs"
          style={{
            background: "rgba(59,130,246,0.07)",
            border: "1px solid rgba(59,130,246,0.15)",
            color: "var(--text-secondary)",
            lineHeight: "1.6",
          }}
        >
          <strong style={{ color: "var(--accent-blue)" }}>Model:</strong> XGBoost + SARIMA Ensemble
          <br />
          <strong style={{ color: "var(--accent-blue)" }}>Blend:</strong> 60% XGB / 40% SARIMA
          <br />
          <strong style={{ color: "var(--accent-blue)" }}>Features:</strong> Lags, rolling stats, calendar, promotions
        </div>

        <button
          type="submit"
          disabled={loading || !storeId || !family}
          style={{
            marginTop: "auto",
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            cursor: loading || !storeId || !family ? "not-allowed" : "pointer",
            background: loading || !storeId || !family
              ? "var(--border)"
              : "linear-gradient(135deg, var(--accent-blue), #2563eb)",
            color: "white",
            fontFamily: "Syne, sans-serif",
            fontWeight: 600,
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
            transition: "opacity 0.2s",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? (
            <>
              <span
                style={{
                  width: "14px", height: "14px", borderRadius: "50%",
                  border: "2px solid rgba(255,255,255,0.3)",
                  borderTopColor: "white",
                  display: "inline-block",
                  animation: "spin 0.7s linear infinite",
                }}
              />
              Running model…
            </>
          ) : (
            <>
              <Play size={14} />
              Run Forecast
            </>
          )}
        </button>
      </form>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
