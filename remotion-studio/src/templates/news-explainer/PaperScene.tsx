import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { HighlightBox } from "../../types";
import { NEWS_COLORS } from "./constants";

export const PaperScene: React.FC<{
  imagePath: string;
  scrollSpeed?: number;
  animMode?: "scroll" | "zoom";
  zoomFrom?: number;
  zoomTo?: number;
  imageFitMode?: "cover" | "contain";
  highlightBoxes?: HighlightBox[];
  accentColor?: string;
  durationFrames: number;
}> = ({
  imagePath,
  scrollSpeed = 30,
  animMode = "scroll",
  zoomFrom = 1.05,
  zoomTo = 1.2,
  imageFitMode,
  highlightBoxes,
  accentColor,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const accent = accentColor ?? NEWS_COLORS.accent;
  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateRight: "clamp" });

  const isZoom = animMode === "zoom";
  const objectFit: "cover" | "contain" = imageFitMode ?? (isZoom ? "cover" : "contain");

  const scrollY = interpolate(
    frame,
    [0, durationFrames],
    [0, -(scrollSpeed * durationFrames / 30)],
    { extrapolateRight: "clamp" }
  );
  const scale = interpolate(
    frame,
    [0, durationFrames],
    [zoomFrom, zoomTo],
    { extrapolateRight: "clamp" }
  );

  const imageTransform = isZoom ? `scale(${scale})` : `translateY(${scrollY}px)`;
  const imageStyle: React.CSSProperties = isZoom
    ? {
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit,
        transform: imageTransform,
        transformOrigin: "center center",
      }
    : {
        width: "100%",
        objectFit,
        transform: imageTransform,
      };

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, opacity: fadeIn }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <Img src={staticFile(imagePath)} style={imageStyle} />
        {highlightBoxes?.map((box, i) => {
          const boxFade = interpolate(
            frame,
            [15 + i * 10, 25 + i * 10],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
          const overlayTransform = isZoom
            ? `scale(${scale})`
            : `translateY(${scrollY}px)`;
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: `${box.x}%`,
                top: `${box.y}%`,
                width: `${box.w}%`,
                height: `${box.h}%`,
                border: `3px solid ${box.color ?? accent}`,
                borderRadius: 4,
                opacity: boxFade,
                backgroundColor: `${box.color ?? accent}22`,
                transform: overlayTransform,
                transformOrigin: "center center",
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
