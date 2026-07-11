import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { NEWS_COLORS } from "./constants";

export const TextScene: React.FC<{
  text: string;
  emphasis?: string[];
  fontSize?: number;
  accentColor?: string;
  durationFrames: number;
}> = ({ text, emphasis = [], fontSize = 48, accentColor, durationFrames }) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;
  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const slideUp = interpolate(frame, [0, 10], [20, 0], { extrapolateRight: "clamp" });

  const renderText = () => {
    if (emphasis.length === 0) return text;
    let result: React.ReactNode[] = [];
    let remaining = text;
    let key = 0;

    for (const word of emphasis) {
      const idx = remaining.indexOf(word);
      if (idx === -1) continue;
      if (idx > 0) result.push(<span key={key++}>{remaining.slice(0, idx)}</span>);
      result.push(
        <span key={key++} style={{ color: accent, fontWeight: 900 }}>{word}</span>
      );
      remaining = remaining.slice(idx + word.length);
    }
    if (remaining) result.push(<span key={key++}>{remaining}</span>);
    return result.length > 0 ? result : text;
  };

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, justifyContent: "center", alignItems: "center", padding: 80 }}>
      <div style={{
        opacity: fadeIn,
        transform: `translateY(${slideUp}px)`,
        fontSize,
        fontFamily: "'Inter', sans-serif",
        fontWeight: 700,
        color: NEWS_COLORS.text,
        textAlign: "center",
        lineHeight: 1.5,
        maxWidth: "90%",
        textShadow: "0 2px 8px rgba(0,0,0,0.6)",
      }}>
        {renderText()}
      </div>
    </AbsoluteFill>
  );
};
