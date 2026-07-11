import React from "react";
import { AbsoluteFill, Img, Video, interpolate, staticFile, useCurrentFrame } from "remotion";
import { NEWS_COLORS } from "./constants";

export const GraphicScene: React.FC<{
  videoPath?: string;
  imagePath?: string;
  imageFit?: "cover" | "contain";
  durationFrames: number;
}> = ({ videoPath, imagePath, imageFit = "cover", durationFrames }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, durationFrames], [1.0, 1.06], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg, opacity: fadeIn }}>
      <div style={{ width: "100%", height: "100%", transform: `scale(${scale})`, transformOrigin: "center center" }}>
        {videoPath && (
          <Video src={staticFile(videoPath)} style={{ width: "100%", height: "100%", objectFit: imageFit }} volume={0} />
        )}
        {imagePath && !videoPath && (
          <Img src={staticFile(imagePath)} style={{ width: "100%", height: "100%", objectFit: imageFit }} />
        )}
      </div>
    </AbsoluteFill>
  );
};
