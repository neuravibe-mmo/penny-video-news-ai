export type DarkMinimalProps = {
  title: string;
  items: string[];
  watermark: string;
  bgVideo: string;
  bgMusic?: string;
  durationSeconds?: number;
};

export type BoldHighlightProps = {
  title: string;
  bodyLines: Array<{
    text: string;
    highlights?: string[];
  }>;
  quote?: string;
  accentColor?: string;
  watermark: string;
  bgVideo: string;
  bgMusic?: string;
  durationSeconds?: number;
};

export type EpicFullscreenProps = {
  lines: Array<{
    text: string;
    isHighlight?: boolean;
  }>;
  accentColor?: string;
  bgVideo: string;
  bgMusic?: string;
  durationSeconds?: number;
};

export type ImageKenBurnsProps = {
  imagePath: string;
  bgColor?: string;
  bgMusic?: string;
  durationSeconds?: number;
};

export type TextSection = {
  lines: string[];
  startSec: number;
  durationSec: number;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  lineHeight?: number;
};

export type WordTiming = {
  word: string;
  start: number; // seconds (from Whisper word_timestamps)
  end: number;
};

export type CaptionSegment = {
  text: string;
  startSec: number;
  endSec: number;
  words?: WordTiming[]; // word-level timestamps for precise sync
  highlights?: string[];
  highlightColor?: string;
  emoji?: string; // AnimatedEmoji name (e.g. "mind-blown") or Unicode fallback
  style?: "normal" | "hook" | "pain" | "solution" | "cta";
  textEffect?: "none" | "word-by-word" | "deep-glow" | "flicker" | "typewriter" | "slam" | "wave";
  captionPosition?: number; // top % position (default 55, near neck area)
};

export type BRollOverlay = {
  mediaPath: string; // image or video path in public/media/
  startSec: number;
  endSec: number;
  position?: "center" | "top-right" | "bottom-left";
  scale?: number; // default 0.6
  borderRadius?: number; // default 20
  label?: string;
};

export type HeyGenClip = {
  videoPath: string;
  durationSeconds: number;
};

export type SoundEffect = {
  audioPath: string;
  startSec: number;
  volume?: number;
};

export type ZoomPulse = {
  timeSec: number;
  scale?: number; // peak scale, default 1.15
  durationFrames?: number; // total pulse duration in frames, default 9 (~0.3s)
  type?: "punch" | "hold" | "slow"; // punch=quick in/out, hold=zoom in + hold + ease out, slow=gradual in/out
  holdSec?: number; // seconds to hold at peak scale (only for "hold" type, default 3)
};

export type BackgroundMusicTrack = {
  audioPath: string;
  startSec: number; // when this track starts playing
  endSec?: number; // when to stop (defaults to end of video)
  volume?: number; // 0.0–1.0 (default 0.12 — subtle background)
  fadeInSec?: number; // fade-in duration (default 1)
  fadeOutSec?: number; // fade-out duration (default 2)
};

export type SceneTransitionConfig = {
  type?: "flash" | "fade-black" | "glitch" | "swipe-left" | "swipe-right" | "zoom-blur";
  durationFrames?: number; // default 12 (~0.4s)
};

export type HeyGenShortProps = {
  clips: HeyGenClip[];
  captions: CaptionSegment[];
  durationSeconds: number;
  crossFadeFrames?: number;
  showProgressBar?: boolean;
  soundEffects?: SoundEffect[];
  zoomPulses?: ZoomPulse[];
  bRollOverlays?: BRollOverlay[];
  backgroundMusic?: BackgroundMusicTrack[]; // multiple tracks with per-track volume & timing
  hookBoostSec?: number; // auto-boost zoom in first N seconds (default 0 = disabled)
  defaultCaptionPosition?: number; // global caption top% (default 55)
  audioPath?: string; // full audio track — plays instead of clip audio (mutes all clips)
  footerText?: string; // centered footer text (e.g. "@tranvanhoang.com")
  outro?: OutroCard; // end card with thank you + CTA
  sceneTransition?: SceneTransitionConfig; // transition effect between clips (default "flash")
};

export type OutroCard = {
  durationSeconds: number; // how long to show (e.g. 3)
  title: string; // main text (e.g. "Cảm ơn bạn đã xem!")
  subtitle?: string; // CTA text (e.g. "Vào tranvanhoang.com/qua để nhận template AI")
  bgColor?: string; // background color (default "#000")
  profileImage?: string; // profile photo path in public/ (e.g. "hoang profile.webp")
};

export type PromptTypingProps = {
  text: string;
  durationSeconds: number;
  title?: string; // label above input box (default "Prompt")
  startDelaySec?: number; // delay before typing starts (default 0.5)
  endPauseSec?: number; // pause after typing finishes (default 1.0)
};

export type ProgressiveReductionProps = {
  sections: TextSection[];
  watermark: string;
  bgVideo: string;
  bgMusic?: string;
  durationSeconds: number;
};

/* ── AI News Explainer ── */

export type HighlightBox = {
  x: number; // % from left (0-100)
  y: number; // % from top (0-100)
  w: number; // % width
  h: number; // % height
  color?: string; // default accent color
};

export type TableRow = {
  left: string; // English term (gray)
  right: string; // Vietnamese explanation (white bold)
};

export type NewsScene = {
  type: "title" | "paper" | "graphic" | "stat" | "table" | "quote" | "text";
  startSec: number;
  endSec: number;

  // Title scene
  headline?: string;
  subheadline?: string;
  badge?: string; // label above headline (e.g. "— COGNITIVE ATTRIBUTION ERROR —")

  // Paper scene
  imagePath?: string;
  scrollSpeed?: number; // pixels per second (default 30) — used when animMode="scroll"
  animMode?: "scroll" | "zoom"; // default "scroll"; "zoom" = Ken Burns scale-in
  zoomFrom?: number; // default 1.05 (initial scale when animMode="zoom")
  zoomTo?: number; // default 1.2 (final scale when animMode="zoom")
  imageFitMode?: "cover" | "contain"; // default: "cover" for zoom, "contain" for scroll
  highlightBoxes?: HighlightBox[];

  // Graphic scene
  videoPath?: string; // animation clip or Ken Burns image-video
  imageFit?: "cover" | "contain"; // default "cover"

  // Stat scene
  number?: string; // "27", "100M", "8%"
  label?: string; // description below number
  countUp?: boolean; // animate number counting up (default true)

  // Table scene
  tableTitle?: string;
  rows?: TableRow[];

  // Quote scene
  quote?: string;
  attribution?: string;

  // Text scene
  text?: string;
  emphasis?: string[]; // words to highlight in accent color
  fontSize?: number; // override default (48)
};

export type AINewsExplainerProps = {
  scenes: NewsScene[];
  audioPath: string;
  captions: CaptionSegment[];
  backgroundMusic?: BackgroundMusicTrack[];
  soundEffects?: SoundEffect[];
  durationSeconds: number;
  showProgressBar?: boolean;
  progressBarPosition?: "top" | "right"; // "right" = vertical like reference video
  accentColor?: string; // default "#ff3333"
  footerText?: string;
  breakingLabel?: string; // top banner label (e.g. "BREAKING NEWS"). When set, renders pulsing red banner at top.
  brandName?: string; // brand shown next to breakingLabel (e.g. "THE AI FIRST")
  pageCounter?: boolean; // show "01/16" counter
  totalPages?: number;
  outro?: OutroCard;
  sceneTransition?: SceneTransitionConfig;
  defaultCaptionPosition?: number; // default 75 (lower than avatar videos)
};

/* ========== NewsShare (richer news-style composition) ========== */

export type NewsShareLogo =
  | "vercel" | "nextjs" | "google" | "github" | "openai" | "anthropic" | "claude"
  | "reddit" | "x" | "twitter";

export type NewsShareIcon =
  | "hacker" | "context" | "oauth" | "google" | "vercel" | "nextjs"
  | "github" | "openai" | "anthropic" | "claude"
  | "warning" | "key" | "database" | "cloud" | "money" | "agent" | "lock"
  | "reddit" | "x" | "twitter" | "clock" | "chart";

export type NewsShareNode = {
  icon: NewsShareIcon;
  label: string;
  sub?: string;
  highlight?: boolean; // red glow
};

export type NewsShareImageMotion = "zoomIn" | "zoomOut" | "panLeft" | "panRight" | "cardPop";
export type NewsShareImageLayout = "backdrop" | "card";

export type NewsShareStep = {
  label: string;
  detail?: string;
};

export type NewsShareScene = {
  type:
    | "hero"
    | "stat"
    | "question"
    | "attackChain"
    | "leakList"
    | "marketListing"
    | "steps"
    | "quote"
    | "quote-2"
    | "cta"
    | "paper"; // bonus: allow paper-scroll/zoom
  startSec: number;
  endSec?: number;
  durationSec?: number;

  /* hero */
  headline?: string;
  subheadline?: string;
  dateChip?: string;
  emphasisWord?: string;
  logo?: NewsShareLogo;

  /* stat */
  value?: string;
  label?: string;
  subLabel?: string;
  color?: "yellow" | "red" | "green" | "blue";

  /* question */
  question?: string;
  kicker?: string;

  /* attackChain */
  title?: string;
  nodes?: NewsShareNode[];

  /* leakList */
  subtitle?: string;
  items?: string[];

  /* marketListing */
  source?: string;
  actor?: string;
  price?: string;
  disclaimer?: string;

  /* steps */
  steps?: NewsShareStep[];

  /* quote / quote-2 */
  text?: string;
  author?: string;
  role?: string;
  accent?: "red" | "yellow" | "green" | "blue";

  /* cta */
  prompt?: string;
  brand?: string;
  tagline?: string;

  /* paper / scene background image */
  imagePath?: string;
  imageMotion?: NewsShareImageMotion;
  imageLayout?: NewsShareImageLayout;
  animMode?: "scroll" | "zoom";
  zoomFrom?: number;
  zoomTo?: number;
  imageFitMode?: "cover" | "contain";
  scrollSpeed?: number;
};

export type TickerItem = string;

export type NewsShareProps = {
  scenes: NewsShareScene[];
  audioPath: string;
  captions: CaptionSegment[];
  backgroundMusic?: BackgroundMusicTrack[];
  soundEffects?: SoundEffect[];
  durationSeconds: number;
  accentColor?: string;
  breakingLabel?: string;
  brandName?: string;
  brandTagline?: string;
  dateLabel?: string;
  tickerItems?: TickerItem[];
  techTokens?: string[];
  showProgressBar?: boolean;
  progressBarPosition?: "top" | "right";
  pageCounter?: boolean;
  totalPages?: number;
  outro?: OutroCard;
  sceneTransition?: SceneTransitionConfig;
  defaultCaptionPosition?: number;
  /** Circular avatar image path in public/ (e.g. "media/logo.jpg") */
  avatarPath?: string;
  /** Creator name shown next to avatar (e.g. "TIN NHANH 24H") */
  creatorName?: string;
  /** @handle watermark at bottom (e.g. "@tinnhanh24h") */
  handle?: string;
};
