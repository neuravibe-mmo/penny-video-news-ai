#!/usr/bin/env python3
"""kyma_tts.py — Text-to-speech via Kyma API (ElevenLabs), auto-chunks long text.

Usage:
  python3 kyma_tts.py <text_file> <output_mp3>

Env:
  KYMA_API_KEY — required
"""

import sys, os, re, requests
from pathlib import Path

KYMA_API_KEY = os.getenv("KYMA_API_KEY")
if not KYMA_API_KEY:
    raise SystemExit("ERROR: KYMA_API_KEY not set")

text_path = Path(sys.argv[1])
out_path = Path(sys.argv[2])
full_text = text_path.read_text(encoding="utf-8").strip()

MAX_CHARS = 4800  # ElevenLabs limit is 5000, keep margin


def split_chunks(text: str, max_chars: int) -> list[str]:
    """Split on sentence boundaries to stay under max_chars."""
    # Split on . ! ? followed by space or end
    sentences = re.split(r'(?<=[.!?])\s+', text)
    chunks, current = [], ""
    for sent in sentences:
        if len(current) + len(sent) + 1 <= max_chars:
            current = (current + " " + sent).strip()
        else:
            if current:
                chunks.append(current)
            # If single sentence exceeds limit, hard-split on spaces
            if len(sent) > max_chars:
                words = sent.split()
                cur = ""
                for w in words:
                    if len(cur) + len(w) + 1 <= max_chars:
                        cur = (cur + " " + w).strip()
                    else:
                        if cur:
                            chunks.append(cur)
                        cur = w
                if cur:
                    chunks.append(cur)
            else:
                current = sent
    if current:
        chunks.append(current)
    return chunks


def tts_chunk(text: str, idx: int) -> bytes:
    resp = requests.post(
        "https://kymaapi.com/v1/audio/speech",
        headers={"Authorization": f"Bearer {KYMA_API_KEY}", "Content-Type": "application/json"},
        json={"model": "eleven-multilingual-v2", "input": text, "voice": "nova", "response_format": "mp3", "speed": 1.0},
        timeout=180,
    )
    if resp.status_code == 200:
        print(f"  chunk {idx}: eleven-multilingual-v2 OK ({len(resp.content)//1024}KB)")
        return resp.content

    print(f"  chunk {idx}: eleven-multilingual-v2 failed ({resp.status_code}), trying minimax-speech-turbo...")
    resp2 = requests.post(
        "https://kymaapi.com/v1/audio/speech",
        headers={"Authorization": f"Bearer {KYMA_API_KEY}", "Content-Type": "application/json"},
        json={"model": "minimax-speech-turbo", "input": text, "voice": "Friendly_Person", "response_format": "mp3"},
        timeout=180,
    )
    if resp2.status_code == 200:
        print(f"  chunk {idx}: minimax-speech-turbo OK ({len(resp2.content)//1024}KB)")
        return resp2.content

    raise SystemExit(f"TTS chunk {idx} error {resp2.status_code}: {resp2.text[:300]}")


chunks = split_chunks(full_text, MAX_CHARS)
print(f"TTS: {len(full_text)} chars split into {len(chunks)} chunk(s)")

audio_parts = []
for i, chunk in enumerate(chunks):
    print(f"  Synthesizing chunk {i+1}/{len(chunks)} ({len(chunk)} chars)...")
    audio_parts.append(tts_chunk(chunk, i+1))

# Concatenate MP3 chunks (raw binary concat works for most players)
out_path.parent.mkdir(parents=True, exist_ok=True)
out_path.write_bytes(b"".join(audio_parts))
total_kb = sum(len(p) for p in audio_parts) // 1024
print(f"TTS saved: {out_path} ({total_kb}KB, {len(chunks)} chunks merged)")
