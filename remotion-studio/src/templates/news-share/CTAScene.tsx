import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "./constants";

export const CTAScene: React.FC<{
  prompt: string;
  brand: string;
  tagline?: string;
  accentColor?: string;
  durationFrames: number;
}> = ({ prompt, brand, tagline, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.accent;

  const promptScale = spring({ frame, fps, config: { damping: 12 }, from: 0.9, to: 1 });
  const promptOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const brandOpacity = interpolate(frame, [14, 30], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const taglineOpacity = interpolate(frame, [28, 44], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const pulseCycle = Math.round(fps * 1.2);
  const heartbeat = interpolate(
    frame % pulseCycle,
    [0, pulseCycle / 2, pulseCycle],
    [1, 1.05, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 50%, ${accent}22 0%, ${COLORS.bg} 70%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        padding: 80, paddingTop: 220, paddingBottom: 520,
        gap: 50,
      }}
    >
      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontSize: 66,
          fontWeight: 800,
          textAlign: "center",
          maxWidth: "92%",
          whiteSpace: "pre-line",
          lineHeight: 1.2,
          transform: `scale(${promptScale})`,
          opacity: promptOpacity,
          textShadow: "0 6px 18px rgba(0,0,0,0.5)",
        }}
      >
        {prompt}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 14,
          padding: "28px 44px",
          background: `${accent}15`,
          border: `2px solid ${accent}`,
          borderRadius: 24,
          transform: `scale(${heartbeat})`,
          opacity: brandOpacity,
          boxShadow: `0 0 36px ${accent}55`,
        }}
      >
        <div
          style={{
            color: accent,
            fontFamily: FONTS.display,
            fontSize: 56,
            fontWeight: 900,
            letterSpacing: 3,
            textShadow: `0 0 18px ${accent}66`,
          }}
        >
          {brand}
        </div>
        {tagline && (
          <div
            style={{
              color: COLORS.textDim,
              fontFamily: FONTS.body,
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: 1,
              textAlign: "center",
              opacity: taglineOpacity,
            }}
          >
            {tagline}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
