"use client";

import { ForecastRun } from "@/lib/api";
import { format, parseISO } from "date-fns";
import { Clock, ChevronRight } from "lucide-react";

interface Props {
  runs: ForecastRun[];
}

export default function RunHistory({ runs }: Props) {
  return (
    <div className="card p-6">
      <div className="flex items-center gap-2 mb-5">
        <Clock size={15} style={{ color: "var(--accent-blue)" }} />
        <h3 className="text-sm font-semibold" style={{ fontFamily: "Syne, sans-serif" }}>
          Recent Runs
        </h3>
        <span
          className="text-xs px-2 py-0.5 rounded-full ml-1"
          style={{
            background: "rgba(59,130,246,0.1)",
            color: "var(--accent-blue)",
            border: "1px solid rgba(59,130,246,0.2)",
          }}
        >
          {runs.length}
        </span>
      </div>

      {runs.length === 0 ? (
        <div className="text-sm py-6 text-center" style={{ color: "var(--text-muted)" }}>
          No forecast runs yet — run your first forecast above.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border)" }}>
                {["Store", "Family", "Model", "MAE", "MAPE", "Horizon", "Run at"].map((h) => (
                  <th
                    key={h}
                    style={{
                      textAlign: "left",
                      padding: "8px 12px",
                      fontSize: "10px",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      color: "var(--text-muted)",
                      fontWeight: 500,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {runs.map((run, i) => (
                <tr
                  key={run.id}
                  style={{
                    borderBottom: i < runs.length - 1 ? "1px solid var(--border-subtle)" : "none",
                    transition: "background 0.15s",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-card-hover)")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                >
                  <td style={{ padding: "10px 12px", color: "var(--text-primary)" }}>
                    Store {run.store_id}
                  </td>
                  <td style={{ padding: "10px 12px" }}>
                    <span
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{
                        background: "rgba(139,92,246,0.1)",
                        color: "#a78bfa",
                        border: "1px solid rgba(139,92,246,0.2)",
                      }}
                    >
                      {run.family}
                    </span>
                  </td>
                  <td style={{ padding: "10px 12px", color: "var(--text-secondary)", fontSize: "11px" }}>
                    XGB+SARIMA
                  </td>
                  <td style={{ padding: "10px 12px", color: "#22d3ee", fontWeight: 600 }}>
                    {run.mae.toFixed(2)}
                  </td>
                  <td style={{ padding: "10px 12px", color: "#a78bfa", fontWeight: 600 }}>
                    {run.mape.toFixed(1)}%
                  </td>
                  <td style={{ padding: "10px 12px", color: "var(--text-secondary)" }}>
                    {run.horizon_days}d
                  </td>
                  <td style={{ padding: "10px 12px", color: "var(--text-muted)", fontSize: "11px" }}>
                    {format(parseISO(run.created_at), "MMM d, HH:mm")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
