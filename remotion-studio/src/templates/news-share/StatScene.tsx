import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS, accentHex } from "./constants";

export const StatScene: React.FC<{
  value: string;
  label: string;
  subLabel?: string;
  color?: "yellow" | "red" | "green" | "blue";
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ value, label, subLabel, color, accentColor, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentHex(color, accentColor);

  const scale = spring({ frame, fps, config: { damping: 10 }, from: 0.5, to: 1 });
  const opacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const labelOpacity = interpolate(frame, [10, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `radial-gradient(circle at 50% 45%, ${accent}22 0%, ${COLORS.bg} 60%)`,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start",
        gap: 32, padding: 80, paddingTop: 220, paddingBottom: 520,
      }}
    >
      <div
        style={{
          color: accent, fontFamily: FONTS.display, fontWeight: 900,
          fontSize: value.length > 6 ? 220 : 320, lineHeight: 0.95,
          transform: `scale(${scale})`,
          opacity,
          textShadow: `0 0 48px ${accent}88`,
          letterSpacing: -4,
        }}
      >
        {value}
      </div>
      <div
        style={{
          color: "#fff", fontFamily: FONTS.body, fontWeight: 700, fontSize: 48,
          textAlign: "center", maxWidth: "85%", lineHeight: 1.3,
          opacity: labelOpacity,
        }}
      >
        {label}
      </div>
      {subLabel && (
        <div
          style={{
            color: COLORS.textMuted, fontFamily: FONTS.mono, fontSize: 24,
            textAlign: "center", letterSpacing: 2, textTransform: "uppercase",
            opacity: interpolate(frame, [18, 32], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          {subLabel}
        </div>
      )}
    </AbsoluteFill>
  );
};
