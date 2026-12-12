import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS, accentHex } from "./constants";

export const QuoteScene: React.FC<{
  text: string;
  author: string;
  role?: string;
  accent?: "red" | "yellow" | "green" | "blue";
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ text, author, role, accent, accentColor: accentProp, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accentColor = accentHex(accent, accentProp);

  const quoteScale = spring({ frame, fps, config: { damping: 12, mass: 0.6 }, from: 0.9, to: 1 });
  const quoteOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const authorOpacity = interpolate(frame, [14, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `radial-gradient(circle at 50% 40%, ${accentColor}1a 0%, ${COLORS.bg} 65%)`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        padding: 90, paddingTop: 220, paddingBottom: 520,
        gap: 40,
      }}
    >
      <div
        style={{
          fontSize: 220,
          color: accentColor,
          fontFamily: FONTS.display,
          fontWeight: 900,
          lineHeight: 0.7,
          textShadow: `0 0 32px ${accentColor}55`,
          opacity: interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" }),
        }}
      >
        "
      </div>

      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontSize: 52,
          fontWeight: 700,
          lineHeight: 1.35,
          textAlign: "center",
          maxWidth: "92%",
          transform: `scale(${quoteScale})`,
          opacity: quoteOpacity,
          textShadow: "0 4px 14px rgba(0,0,0,0.5)",
        }}
      >
        {text}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          opacity: authorOpacity,
        }}
      >
        <div
          style={{
            width: 80,
            height: 3,
            background: accentColor,
            borderRadius: 2,
            marginBottom: 8,
          }}
        />
        <div
          style={{
            color: "#fff",
            fontFamily: FONTS.display,
            fontSize: 36,
            fontWeight: 800,
            letterSpacing: 1,
          }}
        >
          {author}
        </div>
        {role && (
          <div
            style={{
              color: COLORS.textDim,
              fontFamily: FONTS.mono,
              fontSize: 22,
              fontWeight: 500,
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            {role}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
