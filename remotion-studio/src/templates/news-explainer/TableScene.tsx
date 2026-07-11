import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { TableRow } from "../../types";
import { NEWS_COLORS } from "./constants";

export const TableScene: React.FC<{
  tableTitle?: string;
  rows: TableRow[];
  accentColor?: string;
  durationFrames: number;
}> = ({ tableTitle, rows, accentColor, durationFrames }) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;
  const titleFade = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, justifyContent: "center", alignItems: "center", padding: 60 }}>
      {tableTitle && (
        <div style={{
          opacity: titleFade,
          fontSize: 42,
          fontFamily: "'Inter', sans-serif",
          fontWeight: 800,
          color: NEWS_COLORS.text,
          marginBottom: 30,
        }}>
          {tableTitle}
        </div>
      )}

      <div style={{
        width: "88%",
        borderRadius: 16,
        overflow: "hidden",
        border: `1px solid ${NEWS_COLORS.cardBorder}`,
        backgroundColor: NEWS_COLORS.card,
      }}>
        {/* Header */}
        <div style={{
          display: "flex",
          padding: "14px 24px",
          backgroundColor: "rgba(255,255,255,0.06)",
          opacity: titleFade,
        }}>
          <div style={{ flex: 1, fontSize: 16, fontFamily: "'Inter', sans-serif", fontWeight: 600, color: NEWS_COLORS.subtle }}>
            Hiện Tượng Đã Biết
          </div>
        </div>

        {/* Rows */}
        {rows.map((row, i) => {
          const rowFade = interpolate(frame, [10 + i * 8, 20 + i * 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const rowSlide = interpolate(frame, [10 + i * 8, 20 + i * 8], [20, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <div key={i} style={{
              display: "flex",
              alignItems: "center",
              padding: "16px 24px",
              opacity: rowFade,
              transform: `translateY(${rowSlide}px)`,
              borderTop: `1px solid ${NEWS_COLORS.cardBorder}`,
            }}>
              <div style={{
                flex: 0.45,
                fontSize: 20,
                fontFamily: "'JetBrains Mono', monospace",
                color: NEWS_COLORS.subtle,
              }}>
                {row.left}
              </div>
              <div style={{
                flex: 0.55,
                fontSize: 24,
                fontFamily: "'Inter', sans-serif",
                fontWeight: 700,
                color: NEWS_COLORS.text,
              }}>
                {row.right}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
