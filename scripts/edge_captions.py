#!/usr/bin/env python3
"""edge_captions.py — Build Whisper-compatible word-level captions.json from Edge TTS boundaries.

Usage:
  python3 edge_captions.py <boundaries_json> <voiceover_txt> <output_captions_json>

Output format (compatible with api/index.js getAudioDuration & build_props.py load_whisper_words):
  [
    {
      "id": 0,
      "start": 0.05,
      "end": 54.32,
      "text": "...",
      "words": [
        {"word": "Xin", "start": 0.05, "end": 0.42},
        ...
      ]
    }
  ]
"""

import json
import re
import sys
from pathlib import Path


def strip_punct(token: str) -> str:
    return re.sub(r"^[^\w]+|[^\w]+$", "", token, flags=re.UNICODE).lower()


def expand_boundaries_to_words(boundaries: list[dict]) -> list[dict]:
    """Split multi-word boundary entries (e.g. '90 triệu đồng') proportionally into single words."""
    words: list[dict] = []
    # Prefer WordBoundary if any exist; otherwise fall back to SentenceBoundary
    word_events = [b for b in boundaries if b.get("type") == "WordBoundary" and (b.get("text") or "").strip()]
    events = word_events if word_events else [b for b in boundaries if (b.get("text") or "").strip()]

    for ev in events:
        raw_text = (ev.get("text") or "").strip()
        start = float(ev.get("start", 0.0))
        end = float(ev.get("end", start))
        if end < start:
            end = start

        tokens = raw_text.split()
        if not tokens:
            continue
        if len(tokens) == 1:
            words.append({"word": tokens[0], "start": round(start, 3), "end": round(end, 3)})
            continue

        # Proportional split by character weight
        weights = [max(len(t), 1) for t in tokens]
        total_w = sum(weights)
        dur = max(end - start, 0.05 * len(tokens))
        cursor = start
        for tok, w in zip(tokens, weights):
            seg_dur = dur * (w / total_w)
            w_end = cursor + seg_dur
            words.append({"word": tok, "start": round(cursor, 3), "end": round(w_end, 3)})
            cursor = w_end

    # Ensure monotonic timestamps
    for i in range(1, len(words)):
        if words[i]["start"] < words[i - 1]["end"] - 0.05:
            words[i]["start"] = words[i - 1]["end"]
        if words[i]["end"] < words[i]["start"] + 0.04:
            words[i]["end"] = round(words[i]["start"] + 0.06, 3)

    return words


def restore_punctuation(timed_words: list[dict], script_text: str) -> list[dict]:
    """Attach punctuation from the original script where tokens align sequentially."""
    script_tokens = re.sub(r"\s+", " ", script_text).strip().split()
    if not timed_words or not script_tokens:
        return timed_words

    out = [dict(w) for w in timed_words]
    s_idx = 0
    n_script = len(script_tokens)

    for w in out:
        norm_w = strip_punct(w["word"])
        if not norm_w:
            continue
        # Search a small lookahead window in script_tokens for matching bare word
        limit = min(n_script, s_idx + 6)
        for j in range(s_idx, limit):
            if strip_punct(script_tokens[j]) == norm_w:
                w["word"] = script_tokens[j]
                s_idx = j + 1
                break
    return out


def fallback_uniform_words(script_text: str, duration: float) -> list[dict]:
    """Last-resort uniform word timings if no Edge TTS boundary events were returned."""
    tokens = re.sub(r"\s+", " ", script_text).strip().split()
    if not tokens:
        return []
    total = duration if duration > 0 else len(tokens) * 0.35
    weights = [max(len(t), 1) for t in tokens]
    total_w = sum(weights)
    cursor = 0.0
    words: list[dict] = []
    for tok, w in zip(tokens, weights):
        seg = total * (w / total_w)
        words.append({
            "word": tok,
            "start": round(cursor, 3),
            "end": round(cursor + seg, 3),
        })
        cursor += seg
    return words


def main() -> None:
    if len(sys.argv) < 4:
        raise SystemExit("Usage: python3 edge_captions.py <boundaries_json> <voiceover_txt> <output_captions_json>")

    boundaries_path = Path(sys.argv[1])
    voiceover_path = Path(sys.argv[2])
    out_path = Path(sys.argv[3])

    meta = json.loads(boundaries_path.read_text(encoding="utf-8"))
    script_text = voiceover_path.read_text(encoding="utf-8").strip()
    boundaries = meta.get("boundaries") or []
    audio_duration = float(meta.get("duration") or 0.0)

    words = expand_boundaries_to_words(boundaries)
    if words:
        words = restore_punctuation(words, script_text)
        source = "Edge TTS WordBoundary"
    else:
        print("Warning: no Edge TTS boundaries found, falling back to uniform timing")
        words = fallback_uniform_words(script_text, audio_duration)
        source = "uniform fallback"

    if not words:
        raise SystemExit("ERROR: Could not build captions (no words)")

    start_sec = words[0]["start"]
    end_sec = max(audio_duration, words[-1]["end"])

    segments = [
        {
            "id": 0,
            "start": round(start_sec, 3),
            "end": round(end_sec, 3),
            "text": " ".join(w["word"] for w in words),
            "words": words,
        }
    ]

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Captions saved ({source}): {out_path} ({len(words)} words, duration {end_sec:.2f}s)")


if __name__ == "__main__":
    main()
