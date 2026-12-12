import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { NewsShareProps, NewsShareScene, BackgroundMusicTrack } from "../types";
import {
  FPS,
  COLORS,
  FONTS,
  HeroScene,
  StatScene,
  QuestionScene,
  AttackChainScene,
  LeakListScene,
  QuoteScene,
  MarketListingScene,
  StepsScene,
  CTAScene,
  TickerBar,
  SceneImageLayer,
} from "./news-share";
import { CaptionRenderer } from "./heygen-short/CaptionRenderer";
import { PaperScene } from "./news-explainer/PaperScene";
import { loadFonts } from "../fonts";

loadFonts();

/* ── Background music with fade in/out ── */
const BGMusic: React.FC<{
  track: BackgroundMusicTrack;
  totalDurationSec: number;
}> = ({ track, totalDurationSec }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const MAX_BGM_VOLUME = 0.1;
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

/* ── Breaking News banner (top) ── */
const BreakingNewsBanner: React.FC<{
  label: string;
  brandName?: string;
  dateLabel?: string;
  accentColor?: string;
}> = ({ label, brandName, dateLabel, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const accent = accentColor ?? "#ff3333";

  const pulseCycle = Math.round(fps);
  const dotOpacity = interpolate(
    frame % pulseCycle,
    [0, pulseCycle / 2, pulseCycle],
    [1, 0.25, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const slideIn = interpolate(frame, [0, 12], [-60, 0], { extrapolateRight: "clamp" });
  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        top: 60,
        left: 0,
        right: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
        zIndex: 160,
        transform: `translateY(${slideIn}px)`,
        opacity: fadeIn,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: `linear-gradient(90deg, ${accent}, ${accent}dd)`,
          padding: "10px 18px",
          borderRadius: 6,
          boxShadow: `0 4px 16px ${accent}88, 0 0 0 1px rgba(255,255,255,0.08) inset`,
        }}
      >
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            backgroundColor: "#fff",
            opacity: dotOpacity,
            boxShadow: `0 0 14px rgba(255,255,255,${dotOpacity})`,
          }}
        />
        <span
          style={{
            color: "#fff",
            fontSize: 24,
            fontFamily: FONTS.display,
            fontWeight: 900,
            letterSpacing: 2,
            textTransform: "uppercase",
            lineHeight: 1,
          }}
        >
          {label}
        </span>
      </div>
      {brandName && (
        <div
          style={{
            background: "rgba(0,0,0,0.65)",
            padding: "10px 14px",
            borderRadius: 6,
            border: "1px solid rgba(255,255,255,0.15)",
          }}
        >
          <span
            style={{
              color: "#fff",
              fontSize: 20,
              fontFamily: FONTS.display,
              fontWeight: 800,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              lineHeight: 1,
            }}
          >
            {brandName}
          </span>
        </div>
      )}
      {dateLabel && (
        <div
          style={{
            background: "rgba(255,255,255,0.08)",
            padding: "10px 14px",
            borderRadius: 6,
            border: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <span
            style={{
              color: "#fff",
              fontSize: 18,
              fontFamily: FONTS.mono,
              fontWeight: 700,
              letterSpacing: 1.5,
              lineHeight: 1,
            }}
          >
            {dateLabel}
          </span>
        </div>
      )}
    </div>
  );
};

/* ── Vertical progress bar (right side) ── */
const VerticalProgressBar: React.FC<{ totalDuration: number; accentColor?: string }> = ({
  totalDuration,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const progress = Math.min(1, frame / (totalDuration * FPS));
  const accent = accentColor ?? "#ff3333";

  return (
    <div
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        width: 6,
        height: "100%",
        zIndex: 150,
        backgroundColor: "rgba(255,255,255,0.08)",
      }}
    >
      <div
        style={{
          width: "100%",
          height: `${progress * 100}%`,
          background: `linear-gradient(180deg, ${accent}, ${accent}aa)`,
          borderRadius: "0 0 3px 3px",
        }}
      />
    </div>
  );
};

/* ── @handle watermark (bottom center) ── */
const HandleWatermark: React.FC<{ handle: string }> = ({ handle }) => (
  <div
    style={{
      position: "absolute",
      bottom: 48,
      left: 0,
      right: 0,
      display: "flex",
      justifyContent: "center",
      zIndex: 100,
    }}
  >
    <span
      style={{
        color: "rgba(255,255,255,0.70)",
        fontFamily: FONTS.mono,
        fontSize: 26,
        fontWeight: 600,
        letterSpacing: 1,
      }}
    >
      {handle}
    </span>
  </div>
);

/* ── Scene renderer ── */
const SceneRenderer: React.FC<{
  scene: NewsShareScene;
  accentColor: string;
  durationFrames: number;
}> = ({ scene, accentColor, durationFrames }) => {
  const hasBgImage = Boolean(scene.imagePath && scene.type !== "paper" && scene.type !== "cta");

  let content: React.ReactNode;
  switch (scene.type) {
    case "hero":
      content = (
        <HeroScene
          headline={scene.headline ?? ""}
          subheadline={scene.subheadline}
          dateChip={scene.dateChip}
          emphasisWord={scene.emphasisWord}
          logo={scene.logo}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "stat":
      content = (
        <StatScene
          value={scene.value ?? ""}
          label={scene.label ?? ""}
          subLabel={scene.subLabel}
          color={scene.color as "red" | "yellow" | "green" | "blue" | undefined}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "question":
      content = (
        <QuestionScene
          question={scene.question ?? ""}
          kicker={scene.kicker}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "attackChain":
      content = (
        <AttackChainScene
          title={scene.title ?? ""}
          nodes={scene.nodes ?? []}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "leakList":
      content = (
        <LeakListScene
          title={scene.title ?? ""}
          subtitle={scene.subtitle}
          items={scene.items ?? []}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "quote":
    case "quote-2":
      content = (
        <QuoteScene
          text={scene.text ?? ""}
          author={scene.author ?? ""}
          role={scene.role}
          accent={scene.accent as "red" | "yellow" | "green" | "blue" | undefined}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "marketListing":
      content = (
        <MarketListingScene
          source={scene.source ?? ""}
          actor={scene.actor ?? ""}
          price={scene.price ?? ""}
          disclaimer={scene.disclaimer}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "steps":
      content = (
        <StepsScene
          title={scene.title ?? ""}
          steps={scene.steps ?? []}
          accentColor={accentColor}
          durationFrames={durationFrames}
          hasBgImage={hasBgImage}
        />
      );
      break;
    case "cta":
      content = (
        <CTAScene
          prompt={scene.prompt ?? ""}
          brand={scene.brand ?? ""}
          tagline={scene.tagline}
          accentColor={accentColor}
          durationFrames={durationFrames}
        />
      );
      break;
    case "paper":
      content = (
        <PaperScene
          imagePath={scene.imagePath ?? ""}
          animMode={scene.animMode ?? "zoom"}
          zoomFrom={scene.zoomFrom ?? 1.05}
          zoomTo={scene.zoomTo ?? 1.18}
          imageFitMode={scene.imageFitMode ?? "contain"}
          scrollSpeed={scene.scrollSpeed ?? 30}
          accentColor={accentColor}
          durationFrames={durationFrames}
        />
      );
      break;
    default:
      content = <AbsoluteFill style={{ backgroundColor: COLORS.bg }} />;
  }

  if (!hasBgImage) {
    return <>{content}</>;
  }

  return (
    <AbsoluteFill>
      <SceneImageLayer
        imagePath={scene.imagePath!}
        motion={scene.imageMotion}
        layout={scene.imageLayout}
        sceneType={scene.type}
        accentColor={accentColor}
        durationFrames={durationFrames}
      />
      {content}
    </AbsoluteFill>
  );
};

/* ── Creator header (top-left): circular avatar + name ── */
const CreatorHeader: React.FC<{ avatarPath?: string; name?: string }> = ({ avatarPath, name }) => {
  const frame = useCurrentFrame();
  if (!avatarPath && !name) return null;
  const opacity = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const translateY = interpolate(frame, [0, 12], [-16, 0], { extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        top: 52,
        left: 52,
        zIndex: 200,
        display: "flex",
        alignItems: "center",
        gap: 18,
        opacity,
        transform: `translateY(${translateY}px)`,
      }}
    >
      {avatarPath && (
        <div
          style={{
            width: 88,
            height: 88,
            borderRadius: "50%",
            overflow: "hidden",
            border: "2.5px solid rgba(255,255,255,0.3)",
            flexShrink: 0,
          }}
        >
          <Img
            src={staticFile(avatarPath)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      )}
      {name && (
        <span
          style={{
            color: "#fff",
            fontFamily: FONTS.display,
            fontWeight: 800,
            fontSize: 30,
            letterSpacing: 1.5,
            textTransform: "uppercase",
            textShadow: "0 2px 10px rgba(0,0,0,0.6)",
          }}
        >
          {name}
        </span>
      )}
    </div>
  );
};

/* ── Main composition ── */
export const NewsShare: React.FC<NewsShareProps> = ({
  scenes,
  audioPath,
  captions,
  backgroundMusic,
  soundEffects,
  durationSeconds,
  accentColor = "#8b5cf6",
  showProgressBar = true,
  defaultCaptionPosition = 78,
  avatarPath,
  creatorName,
  handle,
}: NewsShareProps) => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {audioPath && <Audio src={staticFile(audioPath)} volume={1} />}

      {scenes.map((scene, i) => {
        const startFrame = Math.round(scene.startSec * FPS);
        const durationFrames = Math.max(1, Math.round((scene.durationSec ?? 0) * FPS));
        return (
          <Sequence key={i} from={startFrame} durationInFrames={durationFrames}>
            <SceneRenderer scene={scene} accentColor={accentColor} durationFrames={durationFrames} />
          </Sequence>
        );
      })}

      <CaptionRenderer
        captions={captions}
        globalStartSec={0}
        totalDuration={durationSeconds}
        defaultCaptionPosition={defaultCaptionPosition}
      />

      {soundEffects?.map((sfx, i) => (
        <Sequence key={`sfx-${i}`} from={Math.round(sfx.startSec * FPS)}>
          <Audio src={staticFile(sfx.audioPath)} volume={sfx.volume ?? 0.7} />
        </Sequence>
      ))}

      {backgroundMusic?.map((track, i) => (
        <Sequence
          key={`bgm-${i}`}
          from={Math.round(track.startSec * FPS)}
          durationInFrames={Math.round(((track.endSec ?? durationSeconds) - track.startSec) * FPS)}
        >
          <BGMusic track={track} totalDurationSec={durationSeconds} />
        </Sequence>
      ))}

      {showProgressBar && <VerticalProgressBar totalDuration={durationSeconds} accentColor={accentColor} />}

      <CreatorHeader avatarPath={avatarPath} name={creatorName} />

      {handle && <HandleWatermark handle={handle} />}
    </AbsoluteFill>
  );
};
