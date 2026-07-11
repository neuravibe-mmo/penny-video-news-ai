#!/usr/bin/env python3
"""whisper_captions.py — transcribe MP3 via Kyma Whisper API

Usage:
  python3 whisper_captions.py <audio_mp3_path> <output_json_path>

Output: JSON array of segments with word-level timestamps
(format compatible with build_props.py load_whisper_words)

Env:
  KYMA_API_KEY — required
"""

import sys, os, json, requests
from pathlib import Path

KYMA_API_KEY = os.getenv("KYMA_API_KEY")
if not KYMA_API_KEY:
    raise SystemExit("ERROR: KYMA_API_KEY not set")

audio_path = Path(sys.argv[1])
out_path = Path(sys.argv[2])

print(f"Transcribing {audio_path.name} via Kyma Whisper...")

with audio_path.open("rb") as f:
    resp = requests.post(
        "https://kymaapi.com/v1/audio/transcriptions",
        headers={"Authorization": f"Bearer {KYMA_API_KEY}"},
        files={"file": (audio_path.name, f, "audio/mpeg")},
        data={
            "model": "whisper-v3-turbo",
            "response_format": "verbose_json",
            "timestamp_granularities[]": "word",
            "language": "vi",
        },
        timeout=180,
    )

if resp.status_code != 200:
    raise SystemExit(f"Whisper error {resp.status_code}: {resp.text[:400]}")

result = resp.json()
segments = result.get("segments", [])

# Some APIs return top-level words instead of segment-level words
if segments and not any("words" in seg for seg in segments):
    top_words = result.get("words", [])
    if top_words:
        # Wrap into single segment
        segments = [{"words": top_words}]

# Last resort: build fake uniform timing from transcript text
if not any(seg.get("words") for seg in segments):
    print("Warning: no word-level timing from Whisper, generating uniform timing")
    text = result.get("text", "")
    words = text.split()
    duration = result.get("duration", len(words) * 0.35)
    step = duration / max(len(words), 1)
    fake_words = [
        {"word": w, "start": round(i * step, 2), "end": round((i + 1) * step - 0.05, 2)}
        for i, w in enumerate(words)
    ]
    segments = [{"words": fake_words}]

out_path.parent.mkdir(parents=True, exist_ok=True)
out_path.write_text(json.dumps(segments, ensure_ascii=False, indent=2), encoding="utf-8")

word_count = sum(len(seg.get("words", [])) for seg in segments)
print(f"Captions saved: {out_path} ({len(segments)} segments, {word_count} words)")
