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

// Extract article text + images from URL
async function fetchArticle(url) {
  const resp = await axios.get(url, {
    timeout: 15000,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; NewsBot/1.0)" },
    maxRedirects: 5,
  });
  const root = parse(resp.data);
  const ogImage = root.querySelector('meta[property="og:image"]')?.getAttribute("content") || "";
  for (const el of root.querySelectorAll("script,style,nav,header,footer,aside,.ads,.advertisement,.sidebar,.menu,.comments")) el.remove();
  const selectors = ["article","[class*='article-body']","[class*='post-content']","[class*='entry-content']","main",".content","#content"];
  let container = null;
  for (const sel of selectors) { const el = root.querySelector(sel); if (el) { container = el; break; } }
  const target = container || root;

  let text = target.structuredText.replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 100) throw new Error("Không đọc được nội dung bài viết.");
  text = text.substring(0, 3500);

  // Extract real image URLs (prefer lazy-load attrs like data-src used by VnExpress, etc.)
  const seen = new Set();
  const images = [];
  const pushImg = (rawUrl, caption = "") => {
    if (!rawUrl) return;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return;
    let abs = trimmed;
    try { abs = new URL(trimmed, url).href; } catch { return; }
    if (!/^https?:\/\//i.test(abs)) return;
    if (/\.svg(\?|$)/i.test(abs) || /\/(icon|logo|avatar|pixel|blank|spacer)\b/i.test(abs)) return;
    if (seen.has(abs)) return;
    seen.add(abs);
    images.push({ url: abs, caption: (caption || "").trim() });
  };

  for (const img of target.querySelectorAll("img")) {
    const candidate =
      img.getAttribute("data-src") ||
      img.getAttribute("data-original") ||
      img.getAttribute("data-lazy-src") ||
      img.getAttribute("data-url") ||
      img.getAttribute("src") ||
      "";
    const alt = img.getAttribute("alt") || img.getAttribute("title") || "";
    pushImg(candidate, alt);
    if (images.length >= 20) break;
  }
  if (!images.length && ogImage) {
    pushImg(ogImage, "Ảnh đại diện bài viết");
  }

  return { text, images };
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

// Get audio duration + grouped caption preview lines from captions JSON
function parseCaptionsInfo(captionsPath, chunkSize = 10) {
  const segs = JSON.parse(fs.readFileSync(captionsPath, "utf8"));
  let maxEnd = 0;
  const words = [];
  for (const seg of segs) {
    if (seg.end) maxEnd = Math.max(maxEnd, seg.end);
    for (const w of (seg.words || [])) {
      if (w.end) maxEnd = Math.max(maxEnd, w.end);
      const t = (w.word || "").trim();
      if (t) words.push({ word: t, start: Number(w.start || 0), end: Number(w.end || 0) });
    }
  }
  const lines = [];
  for (let i = 0; i < words.length; i += chunkSize) {
    const chunk = words.slice(i, i + chunkSize);
    if (!chunk.length) continue;
    lines.push({
      startSec: Number(chunk[0].start.toFixed(2)),
      endSec: Number(chunk[chunk.length - 1].end.toFixed(2)),
      text: chunk.map(w => w.word).join(" "),
    });
  }
  return {
    duration: maxEnd > 0 ? maxEnd : 60,
    wordCount: words.length,
    lines,
  };
}

// Save base64 avatar to Remotion public dir + persistent output dir
function saveAvatar(avatarBase64, slug, remotionMediaDir, jobDir) {
  if (!avatarBase64 || !avatarBase64.startsWith("data:image")) return { remotionPath: null, publicUrl: null };
  try {
    const matches = avatarBase64.match(/^data:image\/(\w+);base64,(.+)$/);
    if (!matches) return { remotionPath: null, publicUrl: null };
    const ext = matches[1] === "jpeg" ? "jpg" : matches[1];
    const data = Buffer.from(matches[2], "base64");
    const filename = `avatar-${slug}.${ext}`;
    fs.writeFileSync(path.join(remotionMediaDir, filename), data);
    let publicUrl = null;
    if (jobDir) {
      const outName = `avatar.${ext}`;
      fs.writeFileSync(path.join(jobDir, outName), data);
      publicUrl = `/output/${slug}/${outName}`;
    }
    return { remotionPath: `media/${filename}`, publicUrl };
  } catch { return { remotionPath: null, publicUrl: null }; }
}

// Live job progress + per-step result store (kept in memory for active/recent jobs)
const jobStore = new Map();
function createJobState(slug, url) {
  const steps = {};
  for (let i = 1; i <= 7; i++) {
    steps[i] = { status: "pending", summary: "", result: null };
  }
  const state = {
    slug,
    url,
    status: "pending",
    currentStep: 0,
    failedStep: null,
    error: null,
    videoUrl: null,
    sizeMb: null,
    steps,
  };
  jobStore.set(slug, state);
  if (jobStore.size > 50) {
    const oldest = jobStore.keys().next().value;
    jobStore.delete(oldest);
  }
  return state;
}

app.get("/api/jobs/:slug", (req, res) => {
  const state = jobStore.get(req.params.slug);
  if (!state) return res.status(404).json({ error: "Job not found" });
  res.json(state);
});

// Serialize renders: only one pipeline runs at a time (prevents stacking/CPU thrash)
let renderChain = Promise.resolve();
function withRenderLock(fn) {
  const result = renderChain.then(fn, fn);
  // Keep the chain alive regardless of success/failure
  renderChain = result.then(() => {}, () => {});
  return result;
}

const ALLOWED_VOICES = new Set(["vi-VN-NamMinhNeural", "vi-VN-HoaiMyNeural"]);
const VOICE_LABELS = {
  "vi-VN-NamMinhNeural": "Nam (Nam Minh)",
  "vi-VN-HoaiMyNeural": "Nữ (Hoài Mỹ)",
};

// Main render endpoint
app.post("/render", (req, res) => {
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

  const jobState = createJobState(slug, url);

  return withRenderLock(async () => {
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

    // Save avatar image for Remotion + persistent preview
    const { remotionPath: avatarPath, publicUrl: avatarOutputUrl } = saveAvatar(
      avatarBase64,
      slug,
      remotionMediaDir,
      jobDir
    );

    const markRunning = (n) => {
      jobState.status = "running";
      jobState.currentStep = n;
      jobState.steps[n].status = "running";
    };
    const markDone = (n, summary, result) => {
      jobState.steps[n] = { status: "done", summary, result };
    };

    let step = 0;
    try {
      // Step 1 — Fetch article text & images
      step = 1;
      markRunning(1);
      console.log(`[${slug}] 1/7 Fetching article...`);
      const { text: articleText, images: articleImages } = await fetchArticle(url);
      const scriptPath = path.join(jobDir, "script.txt");
      const articleImagesPath = path.join(jobDir, "images.json");
      fs.writeFileSync(scriptPath, articleText, "utf8");
      fs.writeFileSync(articleImagesPath, JSON.stringify(articleImages, null, 2), "utf8");
      markDone(
        1,
        `${articleText.length} ký tự${articleImages.length ? ` · ${articleImages.length} ảnh` : ""}`,
        { text: articleText, images: articleImages }
      );

      // Step 2 — Generate scenes + visual_style + image prompts + Vietnamese voiceover via Gemini LLM
      step = 2;
      markRunning(2);
      console.log(`[${slug}] 2/7 Generating scenes + visual style + Vietnamese voiceover...`);
      await runPy([`${SCRIPTS_DIR}/generate_scenes.py`, scriptPath, jobDir, creatorName, ""], env, 300_000);

      // Extract Vietnamese voiceover from scenes_plan.json
      const scenesPlanPath = path.join(jobDir, "scenes_plan.json");
      const scenesPlan = JSON.parse(fs.readFileSync(scenesPlanPath, "utf8"));
      const voiceoverViPath = path.join(jobDir, "voiceover_vi.txt");
      const voiceoverText = scenesPlan.voiceover_vi || scenesPlan.voiceover || "";
      if (!voiceoverText) throw new Error("LLM không tạo được kịch bản tiếng Việt (voiceover_vi field missing)");
      fs.writeFileSync(voiceoverViPath, voiceoverText, "utf8");
      console.log(`[${slug}] Vietnamese voiceover: ${voiceoverText.length} chars`);
      const voWords = voiceoverText.trim().split(/\s+/).filter(Boolean).length;
      const planScenes = Array.isArray(scenesPlan.scenes_plan) ? scenesPlan.scenes_plan : [];
      markDone(
        2,
        `${voWords} từ · ${planScenes.length} phân cảnh`,
        { text: voiceoverText, scenes: planScenes }
      );

      // Step 3 — TTS: Vietnamese voiceover via Edge TTS (free, captures exact word boundaries)
      step = 3;
      markRunning(3);
      console.log(`[${slug}] 3/7 Edge TTS (${selectedVoice}, rate=${selectedRate})...`);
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
      const audioStats = fs.statSync(voiceoverOutPath);
      const audioSizeKb = Math.round(audioStats.size / 1024);
      let ttsDuration = 0;
      try { ttsDuration = Number(JSON.parse(fs.readFileSync(boundariesPath, "utf8")).duration || 0); } catch {}
      const voiceLabel = VOICE_LABELS[selectedVoice] || selectedVoice;
      markDone(
        3,
        `${voiceLabel}${ttsDuration ? ` · ${ttsDuration.toFixed(1)}s` : ""} · ${audioSizeKb} KB`,
        {
          audioUrl: `/output/${slug}/audio/voiceover.mp3`,
          voice: voiceLabel,
          rate: selectedRate,
          duration: ttsDuration,
          sizeKb: audioSizeKb,
        }
      );

      // Step 4 — Build word-level captions from Edge TTS boundaries (no Whisper/Kyma needed)
      step = 4;
      markRunning(4);
      console.log(`[${slug}] 4/7 Syncing word-level captions (Edge TTS)...`);
      const captionsPath = path.join(jobDir, "audio", "captions.json");
      await runPy([`${SCRIPTS_DIR}/edge_captions.py`, boundariesPath, voiceoverViPath, captionsPath], env, 120_000);
      const { duration: audioDuration, wordCount, lines: captionLines } = parseCaptionsInfo(captionsPath);
      console.log(`[${slug}] Audio duration: ${audioDuration.toFixed(1)}s`);
      markDone(
        4,
        `${wordCount} từ · ${captionLines.length} dòng phụ đề`,
        { captions: captionLines, duration: audioDuration, wordCount }
      );

      // Step 5 — Generate style-consistent images for each scene (AI + smart article photo fallback)
      step = 5;
      markRunning(5);
      console.log(`[${slug}] 5/7 Generating scene images...`);
      const sceneImagesDir = path.join(jobDir, "images");
      const sceneImagesManifestPath = path.join(jobDir, "scene_images.json");
      await runPy([
        `${SCRIPTS_DIR}/generate_scene_images.py`,
        "--plan", scenesPlanPath,
        "--out-dir", sceneImagesDir,
        "--remotion-media-dir", remotionMediaDir,
        "--slug", slug,
        "--manifest", sceneImagesManifestPath,
        "--article-images", articleImagesPath,
      ], env, 300_000);

      let sceneImgManifest = { items: [], warnings: [], visual_style: "", ai_count: 0, fallback_count: 0 };
      if (fs.existsSync(sceneImagesManifestPath)) {
        sceneImgManifest = JSON.parse(fs.readFileSync(sceneImagesManifestPath, "utf8"));
      }
      const genItems = sceneImgManifest.items || [];
      const seenPubUrls = new Set();
      const previewImgs = [];
      for (const it of genItems) {
        if (!it.public_url) continue;
        // Show each scene image card cleanly (dedup only if exact same URL + caption)
        const key = `${it.public_url}|${it.caption || ""}`;
        if (seenPubUrls.has(key)) continue;
        seenPubUrls.add(key);
        previewImgs.push({ url: it.public_url, caption: `${it.caption || `Cảnh ${it.scene_index + 1}`} [${it.motion || "zoomIn"}]` });
      }
      const step5Summary = sceneImgManifest.ai_count > 0
        ? `${sceneImgManifest.ai_count} ảnh AI${sceneImgManifest.fallback_count ? ` + ${sceneImgManifest.fallback_count} ảnh bài báo` : ""}`
        : sceneImgManifest.fallback_count > 0
          ? `${sceneImgManifest.fallback_count} cảnh dùng ảnh bài báo`
          : "Không có ảnh (dùng nền mặc định)";
      const regionLabels = { vietnam: "Việt Nam (100% nhân vật & bối cảnh Việt Nam)", international: "Quốc tế", mixed: "Việt Nam & Quốc tế" };
      const styleLines = [];
      if (sceneImgManifest.region_context) {
        styleLines.push(`Bối cảnh bài báo: ${regionLabels[sceneImgManifest.region_context] || sceneImgManifest.region_context}`);
      }
      if (sceneImgManifest.visual_style) styleLines.push(`Phong cách (Art Direction): ${sceneImgManifest.visual_style}`);
      if (sceneImgManifest.warnings && sceneImgManifest.warnings.length) {
        styleLines.push(`Lưu ý: ${sceneImgManifest.warnings.join(" | ")}`);
      }
      markDone(5, step5Summary, {
        text: styleLines.join("\n\n"),
        images: previewImgs,
      });

      // Step 6 — Build props (assemble scenes + images + captions)
      step = 6;
      markRunning(6);
      console.log(`[${slug}] 6/7 Build props...`);
      const propsPath = path.join(jobDir, `${slug}.json`);
      await runPy([
        `${SCRIPTS_DIR}/build_props.py`,
        "--script", voiceoverViPath,
        "--segments", captionsPath,
        "--plan", scenesPlanPath,
        "--scene-images", sceneImagesManifestPath,
        "--out", propsPath,
        "--audio-public-path", audioPublicPath,
        "--duration", String(audioDuration),
      ], env);

      // Inject creator branding + avatar
      let builtProps = null;
      if (fs.existsSync(propsPath)) {
        builtProps = JSON.parse(fs.readFileSync(propsPath, "utf8"));
        if (creatorName) builtProps.creatorName = creatorName;
        if (handle) builtProps.handle = handle;
        if (avatarPath) builtProps.avatarPath = avatarPath;
        fs.writeFileSync(propsPath, JSON.stringify(builtProps, null, 2), "utf8");
      }
      const timedScenes = builtProps?.scenes || [];
      const scenesWithImgCount = timedScenes.filter(sc => sc.imagePath).length;
      markDone(
        6,
        `${timedScenes.length} cảnh${scenesWithImgCount ? ` (${scenesWithImgCount} có ảnh)` : ""} · ${audioDuration.toFixed(1)}s`,
        {
          scenes: timedScenes,
          images: avatarOutputUrl ? [{ url: avatarOutputUrl, caption: creatorName || "Logo kênh" }] : [],
          propsUrl: `/output/${slug}/${slug}.json`,
        }
      );

      // Step 7 — Remotion render (async, non-blocking)
      step = 7;
      markRunning(7);
      console.log(`[${slug}] 7/7 Rendering video...`);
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
      const sizeMb = parseFloat((stats.size / 1024 / 1024).toFixed(1));
      console.log(`[${slug}] Done — ${sizeMb}MB`);

      // Cleanup per-render media files in remotion-studio/public/media (originals remain in output/<slug>/)
      try {
        fs.rmSync(path.join(remotionMediaDir, `${slug}.mp3`), { force: true });
        if (avatarPath) fs.rmSync(path.join(REMOTION_DIR, "public", avatarPath), { force: true });
        for (const it of genItems) {
          if (it.remotion_path) fs.rmSync(path.join(REMOTION_DIR, "public", it.remotion_path), { force: true });
        }
      } catch {}

      const videoUrl = `/output/${slug}.mp4`;
      markDone(7, `${sizeMb} MB`, { videoUrl, sizeMb });
      jobState.status = "done";
      jobState.videoUrl = videoUrl;
      jobState.sizeMb = sizeMb;

      res.json({
        success: true,
        slug,
        video_url: videoUrl,
        video_size_mb: sizeMb,
        steps: jobState.steps,
      });

    } catch (err) {
      console.error(`[${slug}] Step ${step} error:`, err.message);
      jobState.status = "error";
      jobState.failedStep = step;
      jobState.error = err.message;
      if (step >= 1 && step <= 7) {
        jobState.steps[step].status = "error";
      }
      res.status(500).json({ error: err.message, slug, failedStep: step, steps: jobState.steps });
    }
  });
});

app.get("*", (req, res) => res.sendFile(path.join(__dirname, "..", "public", "index.html")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`\n🎬 Penny - Video News AI tại http://localhost:${PORT}\n`));
