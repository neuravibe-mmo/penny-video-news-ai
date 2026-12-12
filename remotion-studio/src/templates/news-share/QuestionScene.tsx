import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "./constants";

export const QuestionScene: React.FC<{
  question: string;
  kicker?: string;
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ question, kicker, accentColor, durationFrames, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.yellow;

  const markScale = spring({ frame, fps, config: { damping: 10, mass: 0.5 }, from: 0.3, to: 1 });
  const markOpacity = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const textOpacity = interpolate(frame, [10, 24], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const kickerSlide = interpolate(frame, [0, 14], [-30, 0], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `radial-gradient(circle at 50% 40%, ${accent}18 0%, ${COLORS.bg} 65%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        padding: 80, paddingTop: 220, paddingBottom: 520,
        gap: 32,
      }}
    >
      {kicker && (
        <div
          style={{
            padding: "8px 20px",
            borderRadius: 999,
            border: `1px solid ${accent}`,
            background: `${accent}22`,
            color: "#fff",
            fontFamily: FONTS.mono,
            fontSize: 22,
            letterSpacing: 3,
            textTransform: "uppercase",
            fontWeight: 800,
            transform: `translateY(${kickerSlide}px)`,
            opacity: interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" }),
          }}
        >
          {kicker}
        </div>
      )}

      <div
        style={{
          fontSize: 420,
          fontFamily: FONTS.display,
          fontWeight: 900,
          color: accent,
          lineHeight: 0.85,
          textShadow: `0 0 60px ${accent}66`,
          transform: `scale(${markScale})`,
          opacity: markOpacity,
          letterSpacing: -8,
        }}
      >
        ?
      </div>

      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontWeight: 800,
          fontSize: 72,
          lineHeight: 1.15,
          textAlign: "center",
          maxWidth: "92%",
          whiteSpace: "pre-line",
          opacity: textOpacity,
          textShadow: "0 4px 14px rgba(0,0,0,0.5)",
        }}
      >
        {question}
      </div>
    </AbsoluteFill>
  );
};
