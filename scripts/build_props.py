#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# ///
"""Generic NewsShare props builder.

Reads:
  - script.txt           — readable source text (caption display)
  - voiceover_script.txt — TTS-friendly variant (word-count anchor for Whisper
                           alignment). Optional; falls back to script.txt.
  - voiceover_segments.json — Whisper word-level timings (from the MP3 built
                              from voiceover_script.txt)
  - scenes_plan.json     — sub-agent output with scenes_plan[i].start_keyword + props

Writes:
  - <slug>.json props file for the Remotion NewsShare composition.

Two-script model:
  - Whisper transcribes what VBee actually read (voiceover_script.txt), so the
    Whisper word count matches voiceover_script. That's the file we use to
    align sentence boundaries to audio timing.
  - Captions should be READABLE for the viewer, so the `text` field of each
    caption comes from script.txt (e.g. "OpenAI", "GPTs"), not the phonetic
    voiceover version (e.g. "Open AI", "Chát Gi Pi Ti").

Both scripts MUST parse into the same number of sentences. The TTS-prep rules
only change word-internal spellings, so sentence count is preserved.

Scene timing algorithm:
  1. Parse both scripts into sentences on .?! (with … normalized to .).
  2. Align voiceover words proportionally to Whisper timings.
  3. Build per-sentence captions — display text from script.txt, startSec/endSec
     from the aligned voiceover timings.
  4. For each scene in scenes_plan: find first sentence whose SCRIPT.TXT text
     contains start_keyword (case-insensitive substring). Scene spans from
     that sentence's startSec to the next scene's first-sentence startSec.
  5. The last scene extends to --duration (total audio length).
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path


def parse_script(script_path: Path) -> tuple[list[list[str]], list[str]]:
    """Return (word-tokenized sentences, raw sentence strings)."""
    raw = script_path.read_text(encoding="utf-8").strip()
    clean = raw.replace("\n", " ").replace("…", ".")
    clean = re.sub(r"\s+", " ", clean).strip()
    raw_sents = [s.strip() for s in re.split(r"(?<=[.?!])\s+", clean) if s.strip()]
    word_sents = [s.split() for s in raw_sents]
    return word_sents, raw_sents


def load_whisper_words(seg_path: Path) -> list[dict]:
    """Load word-level timings INCLUDING text from Whisper output."""
    segments = json.loads(seg_path.read_text(encoding="utf-8"))
    words = []
    for seg in segments:
        for w in seg.get("words", []):
            text = w.get("word", "").strip()
            if text:
                words.append({
                    "word": text,
                    "start": float(w["start"]),
                    "end": float(w["end"]),
                })
    if not words:
        raise ValueError(f"No word-level timings in {seg_path}")
    return words


def build_whisper_captions(whisper_words: list[dict], chunk_size: int = 10) -> list[dict]:
    """Build display captions directly from Whisper words — perfect audio sync.

    - chunk_size=10: ~2-3 lines per caption
    - Appear 150ms early so text is visible when first word is spoken
    - endSec extended to next chunk's startSec (no blank gaps between captions)
    """
    caps = []
    for i in range(0, len(whisper_words), chunk_size):
        chunk = whisper_words[i : i + chunk_size]
        if not chunk:
            continue
        text = " ".join(w["word"] for w in chunk)
        # Show caption 150ms before first word so it's ready when spoken
        start = max(0.0, round(chunk[0]["start"] - 0.15, 2))
        caps.append({
            "text": text,
            "startSec": start,
            "endSec": round(chunk[-1]["end"], 2),
            "highlights": [],
        })
    # Extend each endSec to the next caption's startSec → no blank gaps
    for i in range(len(caps) - 1):
        caps[i]["endSec"] = caps[i + 1]["startSec"]
    return caps


def align(sentences: list[list[str]], whisper: list[dict]) -> list[list[dict]]:
    """Assign each script word a Whisper-derived timing proportionally."""
    flat = [w for s in sentences for w in s]
    n = len(flat)
    m = len(whisper)
    timed: list[dict] = []
    for i, word in enumerate(flat):
        j = min(m - 1, max(0, round(i * (m - 1) / max(1, n - 1))))
        t = whisper[j]
        timed.append({"word": word, "start": round(t["start"], 2), "end": round(t["end"], 2)})

    # Monotonic + min-duration pass
    for i in range(1, len(timed)):
        if timed[i]["start"] < timed[i - 1]["end"] - 0.05:
            timed[i]["start"] = timed[i - 1]["end"]
        if timed[i]["end"] < timed[i]["start"] + 0.08:
            timed[i]["end"] = round(timed[i]["start"] + 0.14, 2)

    out: list[list[dict]] = []
    idx = 0
    for s in sentences:
        out.append(timed[idx : idx + len(s)])
        idx += len(s)
    return out


def merge_display_with_timing(disp_words: list[str], timings: list[dict]) -> list[dict]:
    """Assign each display word a start/end from the voiceover timings.

    If word counts match (common case when script.txt == voiceover_script.txt),
    it's a 1-to-1 copy with the display spelling. If they differ (e.g. voiceover
    split "OpenAI" into "Open AI" so it has more tokens), each display word spans
    a proportional chunk of the voiceover timings — the overall sentence
    startSec/endSec stay accurate, word-by-word highlight is approximate.
    """
    n_disp = len(disp_words)
    n_timed = len(timings)
    if n_disp == 0 or n_timed == 0:
        return []
    if n_disp == n_timed:
        return [
            {"word": dw, "start": t["start"], "end": t["end"]}
            for dw, t in zip(disp_words, timings)
        ]
    out: list[dict] = []
    for i, dw in enumerate(disp_words):
        lo = int(i * n_timed / n_disp)
        hi = int((i + 1) * n_timed / n_disp)
        if hi <= lo:
            hi = lo + 1
        hi = min(hi, n_timed)
        out.append({"word": dw, "start": timings[lo]["start"], "end": timings[hi - 1]["end"]})
    return out


def build_captions(
    sent_word_timings: list[list[dict]],
    disp_word_sents: list[list[str]],
    disp_raw_sents: list[str],
    tech_tokens: set[str],
) -> list[dict]:
    caps: list[dict] = []
    for timings, disp_words, disp_text in zip(sent_word_timings, disp_word_sents, disp_raw_sents):
        merged_words = merge_display_with_timing(disp_words, timings)
        hi: list[str] = []
        for w in disp_words:
            bare = re.sub(r"[.,!?:;\"']", "", w).strip()
            if not bare:
                continue
            if bare.lower() in tech_tokens:
                hi.append(bare)
            elif bare.isdigit():
                hi.append(bare)
        caps.append({
            "text": disp_text,
            "startSec": timings[0]["start"] if timings else 0.0,
            "endSec": timings[-1]["end"] if timings else 0.0,
            "words": merged_words,
            "highlights": list(dict.fromkeys(hi)),
        })
    return caps


def find_first_sentence(sent_texts: list[str], keyword: str, start: int) -> int:
    n = len(sent_texts)
    if n == 0:
        return 0
    # Clamp cursor so range(0, start) never exceeds valid indices
    start = min(start, n - 1)
    kw = keyword.lower().strip()
    if not kw:
        return start
    for i in range(start, n):
        if kw in sent_texts[i].lower():
            return i
    for i in range(0, start):
        if kw in sent_texts[i].lower():
            print(f"  warning: start_keyword {keyword!r} consumed, using cursor {start}")
            return start
    print(f"  warning: start_keyword {keyword!r} not found, using cursor {start}")
    return start


VALID_ICONS = {"hacker","context","oauth","google","vercel","nextjs","github","openai",
               "anthropic","claude","warning","key","database","cloud","money","agent",
               "lock","reddit","x","twitter","clock","chart"}

def _step_to_node(step: dict, idx: int) -> dict:
    """Convert LLM step {label, detail, icon?} → Remotion node {icon, label, sub}."""
    icon = step.get("icon", "")
    if icon not in VALID_ICONS:
        # Pick a sensible default based on position
        icon = ["warning", "clock", "lock", "key", "chart"][idx % 5]
    return {"icon": icon, "label": step.get("label", ""), "sub": step.get("detail") or step.get("sub")}


def normalize_scene(scene: dict) -> dict:
    """Map LLM prop names → Remotion component prop names."""
    sc = dict(scene)
    t = sc.get("type", "")

    # attackChain: LLM generates 'steps:[{label,detail}]', component needs 'nodes:[{icon,label,sub}]'
    if t == "attackChain":
        raw_steps = sc.pop("steps", None) or sc.pop("nodes", [])
        sc["nodes"] = [
            _step_to_node(s, i) if isinstance(s, dict) else {"icon": "warning", "label": str(s)}
            for i, s in enumerate(raw_steps)
        ]

    # quote: LLM may use 'source' instead of 'author'
    if t in ("quote", "quote-2"):
        if "source" in sc and "author" not in sc:
            sc["author"] = sc.pop("source")
        sc.setdefault("author", "")

    # cta: ensure prompt field exists
    if t == "cta":
        sc.setdefault("prompt", sc.get("brand", ""))

    return sc


def build_scenes(
    scenes_plan: list[dict],
    caps: list[dict],
    total_duration: float,
    scene_images_by_idx: dict[int, dict] | None = None,
) -> list[dict]:
    sent_texts = [c["text"] for c in caps]
    indices: list[int] = []
    cursor = 0
    for sp in scenes_plan:
        idx = find_first_sentence(sent_texts, sp.get("start_keyword", ""), cursor)
        indices.append(idx)
        cursor = idx + 1  # next scene starts strictly after current anchor

    n_caps = len(caps)
    img_map = scene_images_by_idx or {}
    scenes: list[dict] = []
    for i, sp in enumerate(scenes_plan):
        start_idx = min(indices[i], n_caps - 1)
        s = caps[start_idx]["startSec"]
        if i < len(scenes_plan) - 1:
            next_idx = min(indices[i + 1], n_caps - 1)
            e = caps[next_idx]["startSec"]
        else:
            e = total_duration
        # Ensure forward progress: scene must be at least 0.5s
        if e <= s:
            e = s + 0.5
        # Support both {props: {...}} and flat {headline: ...} from LLM
        RESERVED = {"type", "start_keyword", "startSec", "durationSec", "props", "image_prompt", "image_motion"}
        scene_props = sp.get("props") or {k: v for k, v in sp.items() if k not in RESERVED}
        raw = {
            "type": sp["type"],
            "startSec": round(s, 2),
            "durationSec": round(max(e - s, 0.5), 2),
            **scene_props,
        }
        img_info = img_map.get(i)
        if img_info and img_info.get("remotion_path"):
            raw["imagePath"] = img_info["remotion_path"]
            if img_info.get("motion"):
                raw["imageMotion"] = img_info["motion"]
            if img_info.get("layout"):
                raw["imageLayout"] = img_info["layout"]
        scenes.append(normalize_scene(raw))
    return scenes


def main() -> None:
    p = argparse.ArgumentParser(description="Build NewsShare props from scripts + Whisper segments + scene plan")
    p.add_argument("--script", required=True, type=Path, help="Readable script — caption display text")
    p.add_argument(
        "--voiceover-script",
        type=Path,
        default=None,
        help="TTS-friendly script used to build voiceover.mp3 (word-count anchor). "
             "Defaults to --script when omitted (legacy single-file mode).",
    )
    p.add_argument("--segments", required=True, type=Path)
    p.add_argument("--plan", required=True, type=Path)
    p.add_argument("--scene-images", type=Path, default=None, help="Optional scene_images.json manifest")
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--audio-public-path", required=True, help="e.g. media/my-slug.mp3")
    p.add_argument("--duration", required=True, type=float, help="Total audio duration in seconds")
    args = p.parse_args()

    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    scenes_plan = plan.get("scenes_plan") or []
    print(f"scenes_plan: {len(scenes_plan)} scenes")

    disp_word_sents, disp_raw_sents = parse_script(args.script)
    vo_path = args.voiceover_script if args.voiceover_script else args.script
    align_word_sents, _ = parse_script(vo_path)
    whisper = load_whisper_words(args.segments)

    if len(disp_word_sents) != len(align_word_sents):
        raise ValueError(
            f"sentence count mismatch: --script has {len(disp_word_sents)} sentences, "
            f"--voiceover-script has {len(align_word_sents)}. The TTS-prep transformer must "
            f"preserve sentence count — check for accidental period/question-mark changes."
        )

    print(f"Display script ({args.script.name}): {len(disp_word_sents)} sentences, "
          f"{sum(len(s) for s in disp_word_sents)} words")
    print(f"Voiceover script ({vo_path.name}): {sum(len(s) for s in align_word_sents)} words for alignment")
    print(f"Whisper: {len(whisper)} words, total {whisper[-1]['end']:.2f}s")

    # For SCENE TIMING: use script alignment (approximate, but needed for keyword matching)
    sent_words = align(align_word_sents, whisper)
    tech_tokens = {t.lower() for t in plan.get("tech_tokens", [])}
    script_caps = build_captions(sent_words, disp_word_sents, disp_raw_sents, tech_tokens)

    print(f"Script captions: {len(script_caps)} sentences (used for scene timing only)")

    scene_images_by_idx: dict[int, dict] = {}
    if args.scene_images and args.scene_images.exists():
        img_manifest = json.loads(args.scene_images.read_text(encoding="utf-8"))
        for item in img_manifest.get("items", []):
            idx = item.get("scene_index")
            if isinstance(idx, int):
                scene_images_by_idx[idx] = item
        print(f"Scene images loaded: {len(scene_images_by_idx)} scene(s)")

    scenes = build_scenes(scenes_plan, script_caps, args.duration, scene_images_by_idx)

    # Cap hero at 5s — hook must be short and punchy
    if scenes and scenes[0]["type"] == "hero" and scenes[0]["durationSec"] > 5.0:
        excess = scenes[0]["durationSec"] - 5.0
        scenes[0]["durationSec"] = 5.0
        if len(scenes) > 1:
            scenes[1]["startSec"] = round(scenes[0]["startSec"] + 5.0, 2)
            scenes[1]["durationSec"] = round(scenes[1]["durationSec"] + excess, 2)

    print(f"\nScenes ({len(scenes)}):")
    for sc in scenes:
        print(f"  {sc['type']:14s} {sc['startSec']:6.2f}s +{sc['durationSec']:5.2f}s")

    # For DISPLAY CAPTIONS: use Whisper words directly → perfect audio sync
    display_caps = build_whisper_captions(whisper, chunk_size=10)
    print(f"Display captions: {len(display_caps)} chunks from Whisper (exact timing)")
    for c in display_caps[:3]:
        print(f"  [{c['startSec']:.2f}-{c['endSec']:.2f}s] {c['text']}")

    props = {
        "audioPath": args.audio_public_path,
        "durationSeconds": args.duration,
        "breakingLabel": plan.get("breaking_label", ""),
        "dateLabel": plan.get("date_label", ""),
        "brandName": plan.get("brand_name", ""),
        "brandTagline": plan.get("brand_tagline", ""),
        "tickerItems": plan.get("ticker_items", []),
        "defaultCaptionPosition": 78,
        "scenes": scenes,
        "captions": display_caps,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(props, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nWrote {args.out}")


if __name__ == "__main__":
    main()
