import React from "react";
import type { NewsShareIcon, NewsShareLogo } from "../../types";
import { COLORS } from "./constants";

type IconKey = NewsShareIcon | NewsShareLogo;

type IconDef = { label: string; bg: string; fg: string; shape?: "triangle" | "circle" | "square" };

const ICON_MAP: Record<IconKey, IconDef> = {
  vercel: { label: "▲", bg: "#000", fg: "#fff", shape: "square" },
  nextjs: { label: "N", bg: "#000", fg: "#fff", shape: "circle" },
  google: { label: "G", bg: "#fff", fg: "#4285F4", shape: "circle" },
  github: { label: "GH", bg: "#24292e", fg: "#fff", shape: "circle" },
  openai: { label: "◯", bg: "#000", fg: "#10a37f", shape: "circle" },
  anthropic: { label: "✶", bg: "#d97757", fg: "#fff", shape: "circle" },
  claude: { label: "✶", bg: "#d97757", fg: "#fff", shape: "circle" },
  reddit: { label: "R", bg: "#ff4500", fg: "#fff", shape: "circle" },
  x: { label: "𝕏", bg: "#000", fg: "#fff", shape: "square" },
  twitter: { label: "𝕏", bg: "#000", fg: "#fff", shape: "square" },
  hacker: { label: "☠", bg: "#3b0000", fg: "#ff3b3b", shape: "circle" },
  context: { label: "🧠", bg: "#1e2838", fg: "#fff", shape: "circle" },
  oauth: { label: "🔑", bg: "#3a2c08", fg: "#ffb400", shape: "circle" },
  warning: { label: "⚠", bg: "#3a2c08", fg: "#ffb400", shape: "square" },
  key: { label: "🔑", bg: "#3a2c08", fg: "#ffb400", shape: "circle" },
  database: { label: "▥", bg: "#15242e", fg: "#3aa9ff", shape: "square" },
  cloud: { label: "☁", bg: "#0f1b2e", fg: "#8fb8ff", shape: "square" },
  money: { label: "$", bg: "#0e2b17", fg: "#00d17a", shape: "circle" },
  agent: { label: "🤖", bg: "#2a1a3a", fg: "#c08fff", shape: "circle" },
  lock: { label: "🔒", bg: "#331a17", fg: "#ff9b66", shape: "circle" },
  clock: { label: "⏱", bg: "#1e1e28", fg: "#fff", shape: "circle" },
  chart: { label: "▦", bg: "#1a2836", fg: "#3aa9ff", shape: "square" },
};

export const IconBadge: React.FC<{
  icon: IconKey;
  size?: number;
  highlight?: boolean;
  accentColor?: string;
}> = ({ icon, size = 96, highlight, accentColor }) => {
  const def = ICON_MAP[icon] ?? { label: "?", bg: "#222", fg: "#fff", shape: "circle" as const };
  const accent = accentColor ?? COLORS.accent;
  const borderRadius = def.shape === "square" ? 14 : def.shape === "triangle" ? 8 : size / 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        background: def.bg,
        color: def.fg,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius,
        fontFamily: "Inter, sans-serif",
        fontSize: size * 0.45,
        fontWeight: 900,
        boxShadow: highlight
          ? `0 0 0 3px ${accent}, 0 0 28px ${accent}88`
          : "0 4px 14px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.08) inset",
      }}
    >
      {def.label}
    </div>
  );
};
