import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "./constants";

export const MarketListingScene: React.FC<{
  source: string;
  actor: string;
  price: string;
  disclaimer?: string;
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ source, actor, price, disclaimer, accentColor, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.green;

  const cardScale = spring({ frame, fps, config: { damping: 11 }, from: 0.9, to: 1 });
  const cardOpacity = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const priceOpacity = interpolate(frame, [12, 26], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: hasBgImage ? "transparent" : `radial-gradient(circle at 50% 50%, ${accent}18 0%, ${COLORS.bg} 70%)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 60,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 880,
          background: COLORS.bgCardAlt,
          borderRadius: 24,
          border: `2px solid ${accent}88`,
          padding: "56px 52px",
          display: "flex",
          flexDirection: "column",
          gap: 28,
          transform: `scale(${cardScale})`,
          opacity: cardOpacity,
          boxShadow: `0 16px 60px rgba(0,0,0,0.5), 0 0 60px ${accent}33`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            paddingBottom: 18,
            borderBottom: `1px solid ${COLORS.border}`,
          }}
        >
          <div
            style={{
              width: 14,
              height: 14,
              borderRadius: "50%",
              background: accent,
              boxShadow: `0 0 14px ${accent}`,
            }}
          />
          <div
            style={{
              color: accent,
              fontFamily: FONTS.mono,
              fontSize: 28,
              fontWeight: 900,
              letterSpacing: 3,
              textTransform: "uppercase",
            }}
          >
            {source}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div
            style={{
              color: COLORS.textMuted,
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            Đối tượng
          </div>
          <div
            style={{
              color: "#fff",
              fontFamily: FONTS.display,
              fontSize: 42,
              fontWeight: 800,
              lineHeight: 1.2,
            }}
          >
            {actor}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            opacity: priceOpacity,
          }}
        >
          <div
            style={{
              color: COLORS.textMuted,
              fontFamily: FONTS.mono,
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: 2,
              textTransform: "uppercase",
            }}
          >
            Giá
          </div>
          <div
            style={{
              color: accent,
              fontFamily: FONTS.display,
              fontSize: price.length > 18 ? 56 : 72,
              fontWeight: 900,
              lineHeight: 1.05,
              textShadow: `0 0 28px ${accent}66`,
              letterSpacing: -1,
            }}
          >
            {price}
          </div>
        </div>

        {disclaimer && (
          <div
            style={{
              color: COLORS.textDim,
              fontFamily: FONTS.body,
              fontSize: 24,
              fontWeight: 500,
              fontStyle: "italic",
              borderTop: `1px solid ${COLORS.border}`,
              paddingTop: 18,
              opacity: interpolate(frame, [22, 34], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            {disclaimer}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
