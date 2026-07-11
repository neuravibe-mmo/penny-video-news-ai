import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { FPS, NEWS_COLORS } from "./constants";

export const TitleScene: React.FC<{
  headline: string;
  subheadline?: string;
  badge?: string;
  accentColor?: string;
  durationFrames: number;
}> = ({ headline, subheadline, badge, accentColor, durationFrames }) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;

  const badgeOpacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const headlineY = interpolate(frame, [4, 16], [40, 0], { extrapolateRight: "clamp" });
  const headlineOpacity = interpolate(frame, [4, 14], [0, 1], { extrapolateRight: "clamp" });
  const subOpacity = interpolate(frame, [14, 24], [0, 1], { extrapolateRight: "clamp" });
  const glowPulse = interpolate(frame, [0, durationFrames], [12, 20], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, justifyContent: "center", alignItems: "center", padding: 60 }}>
      {badge && (
        <div style={{
          opacity: badgeOpacity,
          fontSize: 18,
          fontFamily: "'Inter', sans-serif",
          fontWeight: 500,
          color: NEWS_COLORS.subtle,
          letterSpacing: 4,
          textTransform: "uppercase",
          marginBottom: 16,
          border: `1px solid ${NEWS_COLORS.cardBorder}`,
          padding: "8px 24px",
          borderRadius: 4,
        }}>
          — {badge} —
        </div>
      )}

      <div style={{
        opacity: headlineOpacity,
        transform: `translateY(${headlineY}px)`,
        fontSize: 64,
        fontFamily: "'Inter', sans-serif",
        fontWeight: 900,
        color: NEWS_COLORS.text,
        textAlign: "center",
        lineHeight: 1.2,
        textShadow: `0 0 ${glowPulse}px ${accent}88, 0 0 ${glowPulse * 2}px ${accent}44, 0 2px 8px rgba(0,0,0,0.8)`,
        maxWidth: "90%",
      }}>
        {headline}
      </div>

      {/* Red underline */}
      <div style={{
        width: interpolate(frame, [10, 20], [0, 200], { extrapolateRight: "clamp" }),
        height: 4,
        backgroundColor: accent,
        marginTop: 20,
        borderRadius: 2,
      }} />

      {subheadline && (
        <div style={{
          opacity: subOpacity,
          fontSize: 28,
          fontFamily: "'Inter', sans-serif",
          fontWeight: 400,
          color: NEWS_COLORS.subtle,
          textAlign: "center",
          marginTop: 24,
          maxWidth: "85%",
        }}>
          {subheadline}
        </div>
      )}
    </AbsoluteFill>
  );
};
