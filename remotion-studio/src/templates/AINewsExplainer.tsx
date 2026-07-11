import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { AINewsExplainerProps, BackgroundMusicTrack, OutroCard } from "../types";
import {
  TitleScene,
  PaperScene,
  GraphicScene,
  StatScene,
  TableScene,
  QuoteScene,
  TextScene,
  FPS,
  NEWS_COLORS,
} from "./news-explainer";
import { CaptionRenderer } from "./heygen-short/CaptionRenderer";

/* ── Background music with fade in/out ── */
const BGMusic: React.FC<{
  track: BackgroundMusicTrack;
  totalDurationSec: number;
}> = ({ track, totalDurationSec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const MAX_BGM_VOLUME = 0.10;
  const baseVolume = Math.min(track.volume ?? 0.08, MAX_BGM_VOLUME);
  const fadeIn = track.fadeInSec ?? 1;
  const fadeOut = track.fadeOutSec ?? 2;
  const endSec = track.endSec ?? totalDurationSec;
  const trackDur = endSec - track.startSec;

  const currentSec = frame / fps;
  const vol = interpolate(
    currentSec,
    [0, fadeIn, Math.max(fadeIn, trackDur - fadeOut), trackDur],
    [0, baseVolume, baseVolume, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return <Audio src={staticFile(track.audioPath)} volume={vol} loop />;
};

/* ── Outro end card ── */
const OutroEndCard: React.FC<{ outro: OutroCard }> = ({ outro }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const opacity = interpolate(frame, [0, Math.round(0.4 * fps)], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, Math.round(0.5 * fps)], [0.85, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{
      background: outro.bgColor ?? "linear-gradient(160deg, #0f0c29 0%, #302b63 50%, #24243e 100%)",
      display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 32,
      zIndex: 200, opacity,
    }}>
      <span style={{
        color: "#fff", fontSize: 56, fontFamily: "Inter, sans-serif", fontWeight: 800,
        textAlign: "center", transform: `scale(${scale})`,
        textShadow: "0 0 12px rgba(165,130,255,0.7), 0 2px 8px rgba(0,0,0,0.5)",
      }}>
        {outro.title}
      </span>
      {outro.subtitle && (
        <span style={{
          color: "rgba(255,255,255,0.9)", fontSize: 34, fontFamily: "Inter, sans-serif",
          fontWeight: 500, textAlign: "center", maxWidth: "85%", lineHeight: 1.5,
          opacity: interpolate(frame, [Math.round(0.2 * fps), Math.round(0.6 * fps)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
        }}>
          {outro.subtitle}
        </span>
      )}
    </AbsoluteFill>
  );
};

/* ── Breaking News banner (top) ── */
const BreakingNewsBanner: React.FC<{ label: string; brandName?: string }> = ({ label, brandName }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pulseCycle = Math.round(fps); // 1-second pulse
  const dotOpacity = interpolate(
    frame % pulseCycle,
    [0, pulseCycle / 2, pulseCycle],
    [1, 0.25, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const slideIn = interpolate(frame, [0, 12], [-60, 0], { extrapolateRight: "clamp" });
  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });

  return (
    <div style={{
      position: "absolute", top: 60, left: 0, right: 0,
      display: "flex", justifyContent: "center", alignItems: "center",
      gap: 14, zIndex: 160,
      transform: `translateY(${slideIn}px)`,
      opacity: fadeIn,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        background: "linear-gradient(90deg, #d10000, #ff1a1a)",
        padding: "10px 18px", borderRadius: 6,
        boxShadow: "0 4px 16px rgba(255,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.08) inset",
      }}>
        <div style={{
          width: 12, height: 12, borderRadius: "50%",
          backgroundColor: "#fff", opacity: dotOpacity,
          boxShadow: `0 0 14px rgba(255,255,255,${dotOpacity})`,
        }} />
        <span style={{
          color: "#fff", fontSize: 26, fontFamily: "Inter, sans-serif",
          fontWeight: 900, letterSpacing: 2, textTransform: "uppercase",
          lineHeight: 1,
        }}>
          {label}
        </span>
      </div>
      {brandName && (
        <div style={{
          background: "rgba(0,0,0,0.65)",
          padding: "10px 16px", borderRadius: 6,
          border: "1px solid rgba(255,255,255,0.15)",
        }}>
          <span style={{
            color: "#fff", fontSize: 22, fontFamily: "Inter, sans-serif",
            fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase",
            lineHeight: 1,
          }}>
            {brandName}
          </span>
        </div>
      )}
    </div>
  );
};

/* ── Vertical progress bar (right side) ── */
const VerticalProgressBar: React.FC<{ totalDuration: number }> = ({ totalDuration }) => {
  const frame = useCurrentFrame();
  const progress = Math.min(1, frame / (totalDuration * FPS));

  return (
    <div style={{
      position: "absolute", right: 0, top: 0, width: 6, height: "100%", zIndex: 150,
      backgroundColor: "rgba(255,255,255,0.08)",
    }}>
      <div style={{
        width: "100%",
        height: `${progress * 100}%`,
        background: `linear-gradient(180deg, #ff3333, #ff6644)`,
        borderRadius: "0 0 3px 3px",
      }} />
    </div>
  );
};

/* ── Page counter ── */
const PageCounter: React.FC<{ current: number; total: number }> = ({ current, total }) => (
  <div style={{
    position: "absolute", top: 30, left: 30, zIndex: 150,
    fontSize: 18, fontFamily: "'Inter', sans-serif", fontWeight: 500,
    color: "rgba(255,255,255,0.5)",
  }}>
    {String(current).padStart(2, "0")} / {String(total).padStart(2, "0")}
  </div>
);

/* ── Scene renderer ── */
const SceneRenderer: React.FC<{
  scene: AINewsExplainerProps["scenes"][0];
  accentColor: string;
  durationFrames: number;
}> = ({ scene, accentColor, durationFrames }) => {
  switch (scene.type) {
    case "title":
      return <TitleScene headline={scene.headline ?? ""} subheadline={scene.subheadline} badge={scene.badge} accentColor={accentColor} durationFrames={durationFrames} />;
    case "paper":
      return <PaperScene imagePath={scene.imagePath ?? ""} scrollSpeed={scene.scrollSpeed} animMode={scene.animMode} zoomFrom={scene.zoomFrom} zoomTo={scene.zoomTo} imageFitMode={scene.imageFitMode} highlightBoxes={scene.highlightBoxes} accentColor={accentColor} durationFrames={durationFrames} />;
    case "graphic":
      return <GraphicScene videoPath={scene.videoPath} imagePath={scene.imagePath} imageFit={scene.imageFit} durationFrames={durationFrames} />;
    case "stat":
      return <StatScene number={scene.number ?? "0"} label={scene.label} countUp={scene.countUp} accentColor={accentColor} durationFrames={durationFrames} />;
    case "table":
      return <TableScene tableTitle={scene.tableTitle} rows={scene.rows ?? []} accentColor={accentColor} durationFrames={durationFrames} />;
    case "quote":
      return <QuoteScene quote={scene.quote ?? ""} attribution={scene.attribution} accentColor={accentColor} durationFrames={durationFrames} />;
    case "text":
      return <TextScene text={scene.text ?? ""} emphasis={scene.emphasis} fontSize={scene.fontSize} accentColor={accentColor} durationFrames={durationFrames} />;
    default:
      return <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg }} />;
  }
};

/* ── Main composition ── */
export const AINewsExplainer: React.FC<AINewsExplainerProps> = ({
  scenes,
  audioPath,
  captions,
  backgroundMusic,
  soundEffects,
  durationSeconds,
  showProgressBar = true,
  progressBarPosition = "right",
  accentColor = "#ff3333",
  footerText,
  breakingLabel,
  brandName,
  pageCounter = false,
  totalPages,
  outro,
  defaultCaptionPosition = 75,
}) => {
  const frame = useCurrentFrame();
  const currentPageIdx = scenes.findIndex((s, i) => {
    const startFrame = Math.round(s.startSec * FPS);
    const endFrame = Math.round(s.endSec * FPS);
    return frame >= startFrame && frame < endFrame;
  });

  return (
    <AbsoluteFill style={{ backgroundColor: NEWS_COLORS.bg }}>
      {/* Voiceover audio */}
      {audioPath && <Audio src={staticFile(audioPath)} volume={1} />}

      {/* Scenes */}
      {scenes.map((scene, i) => {
        const startFrame = Math.round(scene.startSec * FPS);
        const durationFrames = Math.round((scene.endSec - scene.startSec) * FPS);
        return (
          <Sequence key={i} from={startFrame} durationInFrames={durationFrames}>
            <SceneRenderer scene={scene} accentColor={accentColor} durationFrames={durationFrames} />
          </Sequence>
        );
      })}

      {/* Captions overlay */}
      <CaptionRenderer
        captions={captions}
        globalStartSec={0}
        totalDuration={durationSeconds}
        defaultCaptionPosition={defaultCaptionPosition}
      />

      {/* Sound effects */}
      {soundEffects?.map((sfx, i) => (
        <Sequence key={`sfx-${i}`} from={Math.round(sfx.startSec * FPS)}>
          <Audio src={staticFile(sfx.audioPath)} volume={sfx.volume ?? 0.7} />
        </Sequence>
      ))}

      {/* Background music */}
      {backgroundMusic?.map((track, i) => (
        <Sequence
          key={`bgm-${i}`}
          from={Math.round(track.startSec * FPS)}
          durationInFrames={Math.round(((track.endSec ?? durationSeconds) - track.startSec) * FPS)}
        >
          <BGMusic track={track} totalDurationSec={durationSeconds} />
        </Sequence>
      ))}

      {/* Progress bar */}
      {showProgressBar && progressBarPosition === "right" && (
        <VerticalProgressBar totalDuration={durationSeconds} />
      )}

      {/* Breaking News banner */}
      {breakingLabel && (
        <BreakingNewsBanner label={breakingLabel} brandName={brandName} />
      )}

      {/* Page counter */}
      {pageCounter && currentPageIdx >= 0 && (
        <PageCounter current={currentPageIdx + 1} total={totalPages ?? scenes.length} />
      )}

      {/* Footer text */}
      {footerText && (
        <div style={{
          position: "absolute", bottom: 30, left: 0, right: 0,
          display: "flex", justifyContent: "center", zIndex: 100,
        }}>
          <span style={{
            color: "rgba(255,255,255,0.6)", fontSize: 24, fontFamily: "Inter, sans-serif",
            fontWeight: 500, letterSpacing: 1,
          }}>
            {footerText}
          </span>
        </div>
      )}

      {/* Outro */}
      {outro && (
        <Sequence from={Math.round(durationSeconds * FPS)} durationInFrames={Math.round(outro.durationSeconds * FPS)}>
          <OutroEndCard outro={outro} />
        </Sequence>
      )}
    </AbsoluteFill>
  );
};
