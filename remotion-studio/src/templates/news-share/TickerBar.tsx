import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONTS } from "./constants";

/**
 * Scrolling ticker bar across the bottom of the composition.
 * Items cycle continuously at a steady px/sec rate.
 */
export const TickerBar: React.FC<{
  items: string[];
  label?: string;
  accentColor?: string;
  speedPxPerSec?: number;
  yPosition?: number;
}> = ({ items, label = "LIVE", accentColor, speedPxPerSec = 120, yPosition = 160 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.accent;

  if (!items || items.length === 0) return null;

  const elapsedSec = frame / fps;
  const offsetPx = elapsedSec * speedPxPerSec;
  const doubled = [...items, ...items, ...items];

  return (
    <div
      style={{
        position: "absolute",
        top: yPosition,
        left: 0,
        right: 0,
        height: 64,
        display: "flex",
        alignItems: "center",
        background: "rgba(0,0,0,0.75)",
        borderTop: `1px solid ${accent}55`,
        borderBottom: `1px solid ${accent}55`,
        overflow: "hidden",
        zIndex: 140,
      }}
    >
      <div
        style={{
          background: accent,
          color: "#000",
          fontFamily: FONTS.mono,
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: 3,
          padding: "0 18px",
          height: "100%",
          display: "flex",
          alignItems: "center",
          textTransform: "uppercase",
          boxShadow: `0 0 18px ${accent}aa`,
          zIndex: 2,
        }}
      >
        {label}
      </div>

      <div
        style={{
          position: "relative",
          flex: 1,
          height: "100%",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            height: "100%",
            display: "flex",
            alignItems: "center",
            gap: 48,
            whiteSpace: "nowrap",
            transform: `translateX(${-offsetPx}px)`,
            paddingLeft: 32,
          }}
        >
          {doubled.map((item, i) => (
            <React.Fragment key={i}>
              <span
                style={{
                  color: "#fff",
                  fontFamily: FONTS.body,
                  fontSize: 26,
                  fontWeight: 600,
                  letterSpacing: 0.5,
                }}
              >
                {item}
              </span>
              <span
                style={{
                  color: accent,
                  fontFamily: FONTS.display,
                  fontSize: 22,
                  fontWeight: 900,
                }}
              >
                ◆
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
