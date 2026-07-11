import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { NEWS_COLORS } from "./constants";

export const StatScene: React.FC<{
  number: string;
  label?: string;
  countUp?: boolean;
  accentColor?: string;
  durationFrames: number;
}> = ({ number, label, countUp = true, accentColor, durationFrames }) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;

  const numericPart = number.replace(/[^0-9.]/g, "");
  const prefix = number.replace(/[0-9.].*/g, "");
  const suffix = number.replace(/.*[0-9.]/, "");
  const targetNum = parseFloat(numericPart) || 0;

  const animatedNum = countUp && targetNum > 0
    ? Math.round(interpolate(frame, [0, Math.min(30, durationFrames)], [0, targetNum], { extrapolateRight: "clamp" }))
    : numericPart;

  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const scaleIn = interpolate(frame, [0, 12], [0.7, 1], { extrapolateRight: "clamp" });
  const labelFade = interpolate(frame, [12, 22], [0, 1], { extrapolateRight: "clamp" });
  const glowPulse = interpolate(frame, [0, durationFrames], [15, 25], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, justifyContent: "center", alignItems: "center", padding: 60 }}>
      <div style={{
        opacity: fadeIn,
        transform: `scale(${scaleIn})`,
        fontSize: 120,
        fontFamily: "'Inter', sans-serif",
        fontWeight: 900,
        color: accent,
        textAlign: "center",
        textShadow: `0 0 ${glowPulse}px ${accent}88, 0 0 ${glowPulse * 2}px ${accent}44`,
      }}>
        {prefix}{animatedNum}{suffix}
      </div>

      {label && (
        <div style={{
          opacity: labelFade,
          fontSize: 36,
          fontFamily: "'Inter', sans-serif",
          fontWeight: 500,
          color: NEWS_COLORS.subtle,
          textAlign: "center",
          marginTop: 20,
          maxWidth: "80%",
        }}>
          {label}
        </div>
      )}
    </AbsoluteFill>
  );
};
