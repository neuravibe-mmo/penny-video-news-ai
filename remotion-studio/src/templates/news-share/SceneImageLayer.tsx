import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { NewsShareImageLayout, NewsShareImageMotion } from "../../types";
import { COLORS } from "./constants";

export const SceneImageLayer: React.FC<{
  imagePath: string;
  motion?: NewsShareImageMotion;
  layout?: NewsShareImageLayout;
  sceneType?: string;
  accentColor?: string;
  durationFrames: number;
}> = ({
  imagePath,
  motion = "zoomIn",
  layout = "backdrop",
  sceneType,
  accentColor = COLORS.accent,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = Math.max(12, durationFrames);

  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });
  const fadeOut = interpolate(frame, [Math.max(0, dur - 8), dur], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = fadeIn * fadeOut;

  // Smooth Ken Burns / Pan / Spring transform
  const ease = Easing.inOut(Easing.ease);
  let scale = 1.08;
  let tx = 0;
  let ty = 0;

  if (motion === "zoomOut") {
    scale = interpolate(frame, [0, dur], [1.18, 1.03], { extrapolateRight: "clamp", easing: ease });
    ty = interpolate(frame, [0, dur], [-10, 10], { extrapolateRight: "clamp", easing: ease });
  } else if (motion === "panLeft") {
    scale = 1.15;
    tx = interpolate(frame, [0, dur], [36, -36], { extrapolateRight: "clamp", easing: ease });
  } else if (motion === "panRight") {
    scale = 1.15;
    tx = interpolate(frame, [0, dur], [-36, 36], { extrapolateRight: "clamp", easing: ease });
  } else if (motion === "cardPop") {
    scale = interpolate(frame, [0, dur], [1.02, 1.12], { extrapolateRight: "clamp", easing: ease });
  } else {
    // zoomIn (default Ken Burns)
    scale = interpolate(frame, [0, dur], [1.03, 1.17], { extrapolateRight: "clamp", easing: ease });
    ty = interpolate(frame, [0, dur], [10, -10], { extrapolateRight: "clamp", easing: ease });
  }

  const src = imagePath.startsWith("http") ? imagePath : staticFile(imagePath);

  // Floating Photo Card mode — ideal on Hero scene where lower-middle (y=770..1300) is open
  if (layout === "card" && sceneType === "hero") {
    const popScale = spring({ frame, fps, config: { damping: 13, mass: 0.65 }, from: 0.86, to: 1 });
    const popY = spring({ frame, fps, config: { damping: 14, mass: 0.65 }, from: 48, to: 0 });
    const tilt = interpolate(frame, [0, 22], [-1.8, 0], { extrapolateRight: "clamp", easing: ease });
    const bgScale = interpolate(frame, [0, dur], [1.16, 1.24], { extrapolateRight: "clamp", easing: ease });

    return (
      <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity }}>
        {/* Blurred parallax backdrop */}
        <AbsoluteFill style={{ overflow: "hidden" }}>
          <Img
            src={src}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${bgScale})`,
              filter: "blur(26px) brightness(0.32) saturate(1.15)",
            }}
          />
          <AbsoluteFill
            style={{
              background: `linear-gradient(180deg, rgba(10,10,15,0.68) 0%, rgba(10,10,15,0.45) 45%, rgba(10,10,15,0.88) 88%, rgba(10,10,15,0.96) 100%)`,
            }}
          />
        </AbsoluteFill>

        {/* Crisp floating photo card safely below headline & above captions */}
        <div
          style={{
            position: "absolute",
            top: 760,
            left: 90,
            right: 90,
            height: 540,
            borderRadius: 24,
            overflow: "hidden",
            border: `2px solid ${accentColor}66`,
            boxShadow: `0 24px 60px rgba(0,0,0,0.65), 0 0 40px ${accentColor}28`,
            transform: `translateY(${popY}px) scale(${popScale}) rotate(${tilt}deg)`,
          }}
        >
          <Img
            src={src}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${scale}) translate(${tx * 0.5}px, ${ty * 0.5}px)`,
            }}
          />
          {/* Subtle inner rim gradient */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(0,0,0,0.08) 0%, transparent 35%, rgba(0,0,0,0.35) 100%)",
            }}
          />
        </div>
      </AbsoluteFill>
    );
  }

  // Full-bleed cinematic backdrop mode (9:16 AI scenes & dense scenes)
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, opacity, overflow: "hidden" }}>
      <Img
        src={src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale}) translate(${tx}px, ${ty}px)`,
          filter: "brightness(0.72) contrast(1.06)",
        }}
      />
      {/* Cinematic dark gradient scrim + subtle accent glow for crisp text legibility */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 85% 55% at 50% 35%, ${accentColor}20 0%, transparent 65%), linear-gradient(180deg, rgba(10,10,15,0.62) 0%, rgba(10,10,15,0.48) 38%, rgba(10,10,15,0.72) 72%, rgba(10,10,15,0.92) 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
