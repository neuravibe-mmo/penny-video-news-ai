import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { NewsShareNode } from "../../types";
import { COLORS, FONTS } from "./constants";
import { IconBadge } from "./IconBadge";

export const AttackChainScene: React.FC<{
  title: string;
  nodes: NewsShareNode[];
  accentColor?: string;
  durationFrames: number;
  hasBgImage?: boolean;
}> = ({ title, nodes, accentColor, durationFrames, hasBgImage }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? COLORS.accent;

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
        padding: 60, paddingTop: 220, paddingBottom: 520,
        gap: 60,
      }}
    >
      <div
        style={{
          color: "#fff",
          fontFamily: FONTS.display,
          fontSize: 56,
          fontWeight: 800,
          textAlign: "center",
          maxWidth: "90%",
          opacity: titleOpacity,
          transform: `translateY(${titleSlide}px)`,
        }}
      >
        {title}
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 26,
          width: "100%",
        }}
      >
        {nodes.map((node, i) => {
          const appearStart = 8 + i * 6;
          const nodeScale = spring({
            frame: Math.max(0, frame - appearStart),
            fps,
            config: { damping: 10, mass: 0.5 },
            from: 0.6,
            to: 1,
          });
          const nodeOpacity = interpolate(
            frame,
            [appearStart, appearStart + 10],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
          const arrowOpacity = i > 0
            ? interpolate(frame, [appearStart - 4, appearStart + 6], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              })
            : 0;
          return (
            <React.Fragment key={i}>
              {i > 0 && (
                <div
                  style={{
                    color: accent,
                    fontSize: 40,
                    fontFamily: FONTS.display,
                    fontWeight: 900,
                    opacity: arrowOpacity,
                    letterSpacing: 4,
                    lineHeight: 1,
                    textShadow: `0 0 18px ${accent}66`,
                  }}
                >
                  ▼
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 28,
                  padding: "18px 28px",
                  background: node.highlight ? `${accent}1A` : COLORS.bgCardAlt,
                  border: node.highlight
                    ? `2px solid ${accent}`
                    : `1px solid ${COLORS.border}`,
                  borderRadius: 18,
                  minWidth: 560,
                  transform: `scale(${nodeScale})`,
                  opacity: nodeOpacity,
                  boxShadow: node.highlight
                    ? `0 0 28px ${accent}55`
                    : "0 4px 18px rgba(0,0,0,0.35)",
                }}
              >
                <IconBadge icon={node.icon} size={96} highlight={node.highlight} accentColor={accent} />
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <div
                    style={{
                      color: "#fff",
                      fontFamily: FONTS.display,
                      fontSize: 40,
                      fontWeight: 800,
                      lineHeight: 1.1,
                    }}
                  >
                    {node.label}
                  </div>
                  {node.sub && (
                    <div
                      style={{
                        color: COLORS.textDim,
                        fontFamily: FONTS.body,
                        fontSize: 24,
                        fontWeight: 500,
                        lineHeight: 1.2,
                      }}
                    >
                      {node.sub}
                    </div>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
