import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "./constants";

type LeakItem = string | { label: string; value?: string };

export const LeakListScene: React.FC<{
  title: string;
  subtitle?: string;
  items: LeakItem[];
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ title, subtitle, items, accentColor, durationFrames, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.yellow;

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
        gap: 36,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <div
          style={{
            color: "#fff",
            fontFamily: FONTS.display,
            fontSize: 64,
            fontWeight: 900,
            textAlign: "center",
            maxWidth: "95%",
            opacity: titleOpacity,
            transform: `translateY(${titleSlide}px)`,
            lineHeight: 1.1,
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div
            style={{
              color: COLORS.textDim,
              fontFamily: FONTS.body,
              fontSize: 30,
              fontWeight: 500,
              textAlign: "center",
              maxWidth: "90%",
              opacity: interpolate(frame, [6, 18], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {subtitle}
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 18,
          width: "100%",
          maxWidth: 880,
        }}
      >
        {items.map((item, i) => {
          const appearStart = 12 + i * 7;
          const opacity = interpolate(frame, [appearStart, appearStart + 10], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const slide = interpolate(frame, [appearStart, appearStart + 12], [40, 0], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 22,
                padding: "20px 28px",
                background: COLORS.bgCardAlt,
                border: `1px solid ${COLORS.border}`,
                borderLeft: `5px solid ${accent}`,
                borderRadius: 14,
                opacity,
                transform: `translateX(${slide}px)`,
                boxShadow: "0 4px 14px rgba(0,0,0,0.3)",
              }}
            >
              <div
                style={{
                  color: accent,
                  fontFamily: FONTS.mono,
                  fontSize: 32,
                  fontWeight: 900,
                  minWidth: 50,
                  textShadow: `0 0 12px ${accent}66`,
                }}
              >
                {String(i + 1).padStart(2, "0")}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div
                  style={{
                    color: "#fff",
                    fontFamily: FONTS.body,
                    fontSize: typeof item === "string" ? 38 : 34,
                    fontWeight: 700,
                    lineHeight: 1.2,
                  }}
                >
                  {typeof item === "string" ? item : item.label}
                </div>
                {typeof item !== "string" && item.value && (
                  <div
                    style={{
                      color: COLORS.textDim,
                      fontFamily: FONTS.body,
                      fontSize: 26,
                      fontWeight: 400,
                      lineHeight: 1.3,
                    }}
                  >
                    {item.value}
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
