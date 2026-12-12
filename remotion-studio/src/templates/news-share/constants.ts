export const FPS = 24;

export const COLORS = {
  bg: "#0a0a0f",
  bgCard: "#15151c",
  bgCardAlt: "#1d1d26",
  border: "rgba(255,255,255,0.08)",
  text: "#ffffff",
  textDim: "rgba(255,255,255,0.72)",
  textMuted: "rgba(255,255,255,0.48)",
  accent: "#8b5cf6",
  yellow: "#ffb400",
  green: "#00d17a",
  blue: "#8b5cf6",
  red: "#ff3b3b",
  purple: "#8b5cf6",
};

export const FONTS = {
  display: "'Be Vietnam Pro', Inter, 'Noto Sans Display', Arial, sans-serif",
  body: "'Be Vietnam Pro', Inter, 'Noto Sans', Arial, sans-serif",
  mono: "'JetBrains Mono', 'Fira Code', monospace",
};

export const accentHex = (key?: "red" | "yellow" | "green" | "blue", fallback?: string) => {
  switch (key) {
    case "red": return COLORS.red;
    case "yellow": return COLORS.yellow;
    case "green": return COLORS.green;
    case "blue": return COLORS.blue;
    default: return fallback ?? COLORS.purple;
  }
};
