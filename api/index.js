const express = require("express");
const path = require("path");
const fs = require("fs");
const { spawn, spawnSync } = require("child_process");
const axios = require("axios");
const { parse } = require("node-html-parser");

// Auto-load .env if present (Node >= 20.12)
const envPath = path.resolve(__dirname, "..", ".env");
if (typeof process.loadEnvFile === "function" && fs.existsSync(envPath)) {
  try { process.loadEnvFile(envPath); } catch {}
}

const app = express();
app.use(express.json({ limit: "20mb" })); // 20mb for base64 avatar
app.use(express.static(path.join(__dirname, "..", "public")));

const ROOT = path.resolve(__dirname, "..");
const REMOTION_DIR = path.join(ROOT, "remotion-studio");
const SCRIPTS_DIR = path.join(ROOT, "scripts");
const OUTPUT_DIR = path.join(ROOT, "output");

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
app.use("/output", express.static(OUTPUT_DIR));
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/config", (req, res) => {
  res.json({
    hasServerGeminiKey: Boolean((process.env.GEMINI_API_KEY || "").trim()),
    defaultVoice: (process.env.TTS_VOICE || "vi-VN-NamMinhNeural").trim(),
    defaultRate: (process.env.TTS_RATE || "+0%").trim(),
  });
});

// Extract article text from URL
async function fetchArticle(url) {
  const resp = await axios.get(url, {
    timeout: 15000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; NewsBot/1.0)" },
    maxRedirects: 5,
  });
  const root = parse(resp.data);
  for (const el of root.querySelectorAll("script,style,nav,header,footer,aside,.ads,.advertisement,.sidebar,.menu,.comments")) el.remove();
  const selectors = ["article","[class*='article-body']","[class*='post-content']","[class*='entry-content']","main",".content","#content"];
  let text = "";
  for (const sel of selectors) { const el = root.querySelector(sel); if (el) { text = el.structuredText; break; } }
  if (!text) text = root.structuredText;
  text = text.replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 100) throw new Error("Không đọc được nội dung bài viết.");
  return text.substring(0, 3500);
}

// Async python runner — does NOT block Node.js event loop
function runPy(args, env, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    const proc = spawn("python3", args, { stdio: ["ignore", "inherit", "pipe"], env });
    let stderr = "";
    proc.stderr.on("data", d => { stderr += d.toString(); });
    const timer = setTimeout(() => { proc.kill(); reject(new Error(`Timeout after ${timeoutMs/1000}s`)); }, timeoutMs);
    proc.on("close", code => {
      clearTimeout(timer);
      if (code !== 0) {
        const raw = stderr.trim() || `python3 exited with code ${code}`;
        const lines = raw.split("\n").filter(l => l.trim() && !l.trim().startsWith('"') && !l.trim().startsWith('{'));
        reject(new Error(lines.slice(-3).join(" | ") || raw.slice(-200)));
      } else resolve();
    });
    proc.on("error", err => { clearTimeout(timer); reject(err); });
  });
}

// Async remotion runner
function runRemotion(args, cwd, timeoutMs = 720_000) {
  // Kill any stale Chrome processes that could block the DevTools port
  spawnSync("pkill", ["-f", "chrome-headless-shell"], { stdio: "ignore" });
  return new Promise((resolve, reject) => {
    const proc = spawn("node_modules/.bin/remotion", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    let stdout = "";
    proc.stdout.on("data", d => { stdout += d.toString(); process.stdout.write(d); });
    proc.stderr.on("data", d => { stderr += d.toString(); process.stderr.write(d); });
    const timer = setTimeout(() => {
      proc.kill();
      spawnSync("pkill", ["-f", "chrome-headless-shell"], { stdio: "ignore" });
      reject(new Error("Remotion render timeout"));
    }, timeoutMs);
    proc.on("close", code => {
      clearTimeout(timer);
      if (code !== 0) {
        const errLines = stderr
          .split("\n")
          .map(l => l.trim())
          .filter(l => l && !l.startsWith("at "));
        const outLines = stdout
          .split("\n")
          .map(l => l.trim())
          .filter(Boolean);
        const picked = errLines.length ? errLines.slice(-3) : outLines.slice(-3);
        reject(new Error(picked.join(" | ") || `Remotion render failed (exit code ${code})`));
      } else resolve();
    });
    proc.on("error", err => { clearTimeout(timer); reject(err); });
  });
}

// Get audio duration from whisper captions JSON
function getAudioDuration(captionsPath) {
  const segs = JSON.parse(fs.readFileSync(captionsPath, "utf8"));
  let maxEnd = 0;
  for (const seg of segs) {
    if (seg.end) maxEnd = Math.max(maxEnd, seg.end);
    for (const w of (seg.words || [])) { if (w.end) maxEnd = Math.max(maxEnd, w.end); }
  }
  return maxEnd > 0 ? maxEnd : 60;
}

// Save base64 avatar to Remotion public dir, return relative path or null
function saveAvatar(avatarBase64, slug, remotionMediaDir) {
  if (!avatarBase64 || !avatarBase64.startsWith("data:image")) return null;
  try {
    const matches = avatarBase64.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!matches) return null;
    const ext = matches[1] === "jpeg" ? "jpg" : matches[1];
    const data = Buffer.from(matches[2], "base64");
    const filename = `avatar-${slug}.${ext}`;
    fs.writeFileSync(path.join(remotionMediaDir, filename), data);
    return `media/${filename}`;
  } catch { return null; }
}

// Serialize renders: only one pipeline runs at a time (prevents stacking/CPU thrash)
let renderChain = Promise.resolve();
function withRenderLock(fn) {
  const result = renderChain.then(fn, fn);
  // Keep the chain alive regardless of success/failure
  renderChain = result.then(() => {}, () => {});
  return result;
}

const ALLOWED_VOICES = new Set(["vi-VN-NamMinhNeural", "vi-VN-HoaiMyNeural"]);

// Main render endpoint
app.post("/render", (req, res) => withRenderLock(async () => {
  const {
    url,
    slug,
    geminiApiKey = "",
    kymaApiKey = "",
    ttsVoice = "",
    ttsRate = "",
    creatorName = "",
    handle = "",
    avatarBase64 = "",
  } = req.body;
  if (!url || !slug) return res.status(400).json({ error: "Thiếu url hoặc slug" });

  const resolvedGeminiKey = (geminiApiKey || process.env.GEMINI_API_KEY || "").trim();
  const resolvedKymaKey = (kymaApiKey || process.env.KYMA_API_KEY || "").trim();
  const resolvedOpenRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!resolvedGeminiKey && !resolvedKymaKey && !resolvedOpenRouterKey) {
    return res.status(400).json({ error: "Thiếu Gemini API Key. Vui lòng nhập trong ⚙ Cài đặt hoặc file .env." });
  }

  const selectedVoice = ALLOWED_VOICES.has(ttsVoice)
    ? ttsVoice
    : (process.env.TTS_VOICE || "vi-VN-NamMinhNeural").trim();
  const selectedRate = /^[+-]\d{1,2}%$/.test((ttsRate || "").trim())
    ? ttsRate.trim()
    : (process.env.TTS_RATE || "+0%").trim();

  const jobDir = path.join(OUTPUT_DIR, slug);
  fs.mkdirSync(path.join(jobDir, "audio"), { recursive: true });
  const videoOut = path.join(OUTPUT_DIR, `${slug}.mp4`);
  const env = {
    ...process.env,
    CREATOR_NAME: creatorName,
    CREATOR_HANDLE: handle,
    TTS_VOICE: selectedVoice,
    TTS_RATE: selectedRate,
  };
  if (geminiApiKey && geminiApiKey.trim()) {
    env.GEMINI_API_KEY = geminiApiKey.trim();
  }
  if (kymaApiKey && kymaApiKey.trim()) {
    env.KYMA_API_KEY = kymaApiKey.trim();
  }

  const remotionMediaDir = path.join(REMOTION_DIR, "public", "media");
  fs.mkdirSync(remotionMediaDir, { recursive: true });

  // Save avatar image for Remotion
  const avatarPath = saveAvatar(avatarBase64, slug, remotionMediaDir);

  let step = 0;
  try {
    // Step 1 — Fetch article
    step = 1;
    console.log(`[${slug}] 1/6 Fetching article...`);
    const articleText = await fetchArticle(url);
    const scriptPath = path.join(jobDir, "script.txt");
    fs.writeFileSync(scriptPath, articleText, "utf8");

    // Step 2 — Generate scenes + Vietnamese voiceover via Gemini LLM
    step = 2;
    console.log(`[${slug}] 2/6 Generating scenes + Vietnamese voiceover...`);
    await runPy([`${SCRIPTS_DIR}/generate_scenes.py`, scriptPath, jobDir, creatorName, ""], env, 300_000);

    // Extract Vietnamese voiceover from scenes_plan.json
    const scenesPlanPath = path.join(jobDir, "scenes_plan.json");
    const scenesPlan = JSON.parse(fs.readFileSync(scenesPlanPath, "utf8"));
    const voiceoverViPath = path.join(jobDir, "voiceover_vi.txt");
    const voiceoverText = scenesPlan.voiceover_vi || scenesPlan.voiceover || "";
    if (!voiceoverText) throw new Error("LLM không tạo được kịch bản tiếng Việt (voiceover_vi field missing)");
    fs.writeFileSync(voiceoverViPath, voiceoverText, "utf8");
    console.log(`[${slug}] Vietnamese voiceover: ${voiceoverText.length} chars`);

    // Step 3 — TTS: Vietnamese voiceover via Edge TTS (free, captures exact word boundaries)
    step = 3;
    console.log(`[${slug}] 3/6 Edge TTS (${selectedVoice}, rate=${selectedRate})...`);
    const voiceoverOutPath = path.join(jobDir, "audio", "voiceover.mp3");
    const boundariesPath = path.join(jobDir, "audio", "boundaries.json");
    await runPy(
      [`${SCRIPTS_DIR}/edge_tts_gen.py`, voiceoverViPath, voiceoverOutPath, boundariesPath, selectedVoice, selectedRate],
      env,
      300_000
    );

    // Copy audio to Remotion public/media
    const audioPublicPath = `media/${slug}.mp3`;
    fs.copyFileSync(voiceoverOutPath, path.join(remotionMediaDir, `${slug}.mp3`));

    // Step 4 — Build word-level captions from Edge TTS boundaries (no Whisper/Kyma needed)
    step = 4;
    console.log(`[${slug}] 4/6 Syncing word-level captions (Edge TTS)...`);
    const captionsPath = path.join(jobDir, "audio", "captions.json");
    await runPy([`${SCRIPTS_DIR}/edge_captions.py`, boundariesPath, voiceoverViPath, captionsPath], env, 120_000);
    const audioDuration = getAudioDuration(captionsPath);
    console.log(`[${slug}] Audio duration: ${audioDuration.toFixed(1)}s`);

    // Step 5 — Build props (use Vietnamese voiceover as script for captions)
    step = 5;
    console.log(`[${slug}] 5/6 Build props...`);
    const propsPath = path.join(jobDir, `${slug}.json`);
    await runPy([
      `${SCRIPTS_DIR}/build_props.py`,
      "--script", voiceoverViPath,
      "--segments", captionsPath,
      "--plan", scenesPlanPath,
      "--out", propsPath,
      "--audio-public-path", audioPublicPath,
      "--duration", String(audioDuration),
    ], env);

    // Inject creator branding + avatar
    if (fs.existsSync(propsPath)) {
      const props = JSON.parse(fs.readFileSync(propsPath, "utf8"));
      if (creatorName) props.creatorName = creatorName;
      if (handle) props.handle = handle;
      if (avatarPath) props.avatarPath = avatarPath;
      fs.writeFileSync(propsPath, JSON.stringify(props, null, 2), "utf8");
    }

    // Step 6 — Remotion render (async, non-blocking)
    step = 6;
    console.log(`[${slug}] 6/6 Rendering video...`);
    await runRemotion(
      [
        "render", "src/index.ts", "NewsShare", videoOut,
        `--props=${propsPath}`,
        `--concurrency=${process.env.RENDER_CONCURRENCY || "3"}`,
        "--x264-preset=faster",
        "--jpeg-quality=80",
        "--timeout=120000",
      ],
      REMOTION_DIR
    );

    const stats = fs.statSync(videoOut);
    console.log(`[${slug}] Done — ${(stats.size / 1024 / 1024).toFixed(1)}MB`);

    // Cleanup per-render media files to keep public/media small
    try {
      fs.rmSync(path.join(remotionMediaDir, `${slug}.mp3`), { force: true });
      if (avatarPath) fs.rmSync(path.join(REMOTION_DIR, "public", avatarPath), { force: true });
    } catch {}

    res.json({ success: true, slug, video_url: `/output/${slug}.mp4`, video_size_mb: parseFloat((stats.size / 1024 / 1024).toFixed(1)) });

  } catch (err) {
    console.error(`[${slug}] Step ${step} error:`, err.message);
    res.status(500).json({ error: err.message, slug, failedStep: step });
  }
}));

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "..", "public", "index.html")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`\n🎬 Penny - Video News AI tại http://localhost:${PORT}\n`));
