import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { NewsShareStep } from "../../types";
import { COLORS, FONTS } from "./constants";

export const StepsScene: React.FC<{
  title: string;
  steps: NewsShareStep[];
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ title, steps, accentColor, durationFrames, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.green;

  const titleOpacity = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const titleSlide = interpolate(frame, [0, 14], [-30, 0], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `linear-gradient(180deg, ${COLORS.bg} 0%, ${COLORS.bgCard} 100%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        padding: 70, paddingTop: 220, paddingBottom: 520,
        gap: 48,
      }}
    >
      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontSize: 64,
          fontWeight: 900,
          textAlign: "center",
          maxWidth: "92%",
          opacity: titleOpacity,
          transform: `translateY(${titleSlide}px)`,
          lineHeight: 1.1,
        }}
      >
        {title}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 22,
          width: "100%",
          maxWidth: 880,
        }}
      >
        {steps.map((step, i) => {
          const appearStart = 12 + i * 10;
          const opacity = interpolate(frame, [appearStart, appearStart + 12], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const slide = interpolate(frame, [appearStart, appearStart + 14], [50, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "stretch",
                gap: 20,
                padding: 24,
                background: COLORS.bgCardAlt,
                border: `1px solid ${COLORS.border}`,
                borderRadius: 18,
                opacity,
                transform: `translateX(${slide}px)`,
                boxShadow: "0 4px 18px rgba(0,0,0,0.35)",
              }}
            >
              <div
                style={{
                  minWidth: 92,
                  height: 92,
                  borderRadius: 16,
                  background: accent,
                  color: "#000",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-start",
                  fontFamily: FONTS.display,
                  fontSize: 52,
                  fontWeight: 900,
                  boxShadow: `0 0 20px ${accent}66`,
                }}
              >
                {i + 1}
              </div>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "flex-start",
                  gap: 4,
                  flex: 1,
                }}
              >
                <div
                  style={{
                    color: "#fff",
                    fontFamily: FONTS.display,
                    fontSize: 36,
                    fontWeight: 800,
                    lineHeight: 1.2,
                  }}
                >
                  {step.label}
                </div>
                {step.detail && (
                  <div
                    style={{
                      color: COLORS.textDim,
                      fontFamily: FONTS.body,
                      fontSize: 24,
                      fontWeight: 500,
                      lineHeight: 1.3,
                    }}
                  >
                    {step.detail}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
