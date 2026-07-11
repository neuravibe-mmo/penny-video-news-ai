import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { NEWS_COLORS } from "./constants";

export const QuoteScene: React.FC<{
  quote: string;
  attribution?: string;
  accentColor?: string;
  durationFrames: number;
}> = ({ quote, attribution, accentColor, durationFrames }) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;
  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const slideUp = interpolate(frame, [0, 12], [30, 0], { extrapolateRight: "clamp" });
  const attrFade = interpolate(frame, [15, 25], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, justifyContent: "center", alignItems: "center", padding: 60 }}>
      <div style={{
        width: "85%",
        backgroundColor: NEWS_COLORS.chalkboard,
        border: `3px solid ${NEWS_COLORS.chalkboardBorder}`,
        borderRadius: 12,
        padding: "40px 36px",
        opacity: fadeIn,
        transform: `translateY(${slideUp}px)`,
      }}>
        <div style={{
          fontSize: 32,
          fontFamily: "'Georgia', 'Noto Serif', serif",
          fontStyle: "italic",
          color: "#e8e8d0",
          lineHeight: 1.6,
          textShadow: "0 1px 3px rgba(0,0,0,0.4)",
        }}>
          "{quote}"
        </div>

        {attribution && (
          <div style={{
            opacity: attrFade,
            fontSize: 22,
            fontFamily: "'Inter', sans-serif",
            fontWeight: 500,
            color: accent,
            marginTop: 20,
            textAlign: "right",
          }}>
            — {attribution}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
