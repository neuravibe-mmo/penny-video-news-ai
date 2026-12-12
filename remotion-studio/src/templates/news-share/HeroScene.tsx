import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { NewsShareLogo } from "../../types";
import { COLORS, FONTS } from "./constants";

export const HeroScene: React.FC<{
  headline: string;
  subheadline?: string;
  dateChip?: string;
  emphasisWord?: string;
  logo?: NewsShareLogo;
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ headline, subheadline, accentColor, durationFrames, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.accent;

  const headlineScale = spring({ frame, fps, config: { damping: 14, mass: 0.5 }, from: 0.9, to: 1 });
  const headlineOpacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const subOpacity = interpolate(frame, [8, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lineWidth = interpolate(frame, [4, 22], [0, 1], { extrapolateRight: "clamp" });
  const tagOpacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `radial-gradient(ellipse 80% 60% at 50% 30%, ${accent}28 0%, ${COLORS.bg} 65%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        paddingTop: 240,
        paddingLeft: 80,
        paddingRight: 80,
        paddingBottom: 520,
        gap: 0,
      }}
    >
      {/* BREAKING tag */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        marginBottom: 36,
        opacity: tagOpacity,
      }}>
        <div style={{
          width: 8, height: 8, borderRadius: "50%",
          background: "#ff4444",
          boxShadow: "0 0 10px #ff444499",
        }} />
        <span style={{
          color: "#ff4444",
          fontFamily: FONTS.mono,
          fontSize: 22,
          fontWeight: 700,
          letterSpacing: 3,
          textTransform: "uppercase",
        }}>
          BREAKING NEWS
        </span>
      </div>

      {/* Headline */}
      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontWeight: 900,
          fontSize: headline.length > 28 ? 86 : 108,
          lineHeight: 1.05,
          textAlign: "center",
          transform: `scale(${headlineScale})`,
          opacity: headlineOpacity,
          textShadow: `0 0 40px ${accent}44, 0 6px 18px rgba(0,0,0,0.6)`,
          maxWidth: "95%",
          marginBottom: 28,
        }}
      >
        {headline}
      </div>

      {/* Accent divider line */}
      <div style={{
        height: 3,
        width: `${lineWidth * 120}px`,
        background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
        borderRadius: 2,
        marginBottom: 28,
      }} />

      {/* Subheadline */}
      {subheadline && (
        <div
          style={{
            color: "rgba(255,255,255,0.75)",
            fontFamily: FONTS.body,
            fontSize: 34,
            fontWeight: 500,
            textAlign: "center",
            maxWidth: "85%",
            lineHeight: 1.4,
            opacity: subOpacity,
          }}
        >
          {subheadline}
        </div>
      )}
    </AbsoluteFill>
  );
};
