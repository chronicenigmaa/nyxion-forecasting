"use client";

const colorMap: Record<string, { bg: string; text: string; border: string }> = {
  blue:   { bg: "rgba(59,130,246,0.1)",  text: "#60a5fa", border: "rgba(59,130,246,0.25)" },
  cyan:   { bg: "rgba(6,182,212,0.1)",   text: "#22d3ee", border: "rgba(6,182,212,0.25)" },
  violet: { bg: "rgba(139,92,246,0.1)",  text: "#a78bfa", border: "rgba(139,92,246,0.25)" },
  green:  { bg: "rgba(16,185,129,0.1)",  text: "#34d399", border: "rgba(16,185,129,0.25)" },
  amber:  { bg: "rgba(245,158,11,0.1)",  text: "#fbbf24", border: "rgba(245,158,11,0.25)" },
};

interface Props {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  color?: keyof typeof colorMap;
  subtitle?: string;
}

export default function MetricCard({ icon, label, value, color = "blue", subtitle }: Props) {
  const c = colorMap[color];
  return (
    <div
      className="card p-5 flex flex-col gap-3"
      style={{ background: "var(--bg-card)" }}
    >
      <div className="flex items-center gap-2">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}
        >
          {icon}
        </div>
        <span className="text-xs uppercase tracking-widest" style={{ color: "var(--text-muted)" }}>
          {label}
        </span>
      </div>
      <div>
        <div
          className="text-3xl font-bold"
          style={{ fontFamily: "Syne, sans-serif", color: "var(--text-primary)" }}
        >
          {value}
        </div>
        {subtitle && (
          <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
