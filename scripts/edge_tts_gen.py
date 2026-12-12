#!/usr/bin/env python3
"""edge_tts_gen.py — Free Vietnamese neural TTS via Microsoft Edge TTS.

Generates an MP3 audio file AND saves exact word/sentence boundary timestamps
captured directly from the Edge TTS stream (used by Step 4 for caption sync).

Usage:
  python3 edge_tts_gen.py <text_file> <output_mp3> <boundaries_json> [voice] [rate]

Voices (Vietnamese):
  - vi-VN-NamMinhNeural (default, male)
  - vi-VN-HoaiMyNeural  (female)
"""

import asyncio
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

try:
    import edge_tts
except ImportError:
    subprocess.run([sys.executable, "-m", "pip", "install", "edge-tts", "-q"], check=True)
    import edge_tts

DEFAULT_VOICE = "vi-VN-NamMinhNeural"
DEFAULT_RATE = "+0%"
MAX_CHARS = 3000


def split_chunks(text: str, max_chars: int = MAX_CHARS) -> list[str]:
    """Split text cleanly on sentence boundaries if longer than max_chars."""
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= max_chars:
        return [text] if text else []

    sentences = re.split(r"(?<=[.!?…])\s+", text)
    chunks: list[str] = []
    current = ""
    for sent in sentences:
        if len(current) + len(sent) + 1 <= max_chars:
            current = (current + " " + sent).strip()
        else:
            if current:
                chunks.append(current)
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
                current = cur
            else:
                current = sent
    if current:
        chunks.append(current)
    return chunks


def get_mp3_duration(mp3_path: Path) -> float:
    """Return exact MP3 duration in seconds via ffprobe (0.0 if unavailable)."""
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v", "error",
                "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1",
                str(mp3_path),
            ],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=15,
        ).strip()
        val = float(out)
        return val if val > 0 else 0.0
    except Exception:
        return 0.0


async def synthesize_chunk(text: str, voice: str, rate: str) -> tuple[bytes, list[dict]]:
    """Synthesize one text chunk with retry, returning (mp3_bytes, boundary_events)."""
    last_err = None
    for attempt in range(3):
        try:
            comm = edge_tts.Communicate(
                text=text,
                voice=voice,
                rate=rate,
                boundary="WordBoundary",
            )
            audio = bytearray()
            boundaries: list[dict] = []
            async for chunk in comm.stream():
                ctype = chunk.get("type")
                if ctype == "audio":
                    audio.extend(chunk["data"])
                elif ctype in ("WordBoundary", "SentenceBoundary"):
                    start = chunk["offset"] / 1e7
                    dur = chunk["duration"] / 1e7
                    boundaries.append({
                        "type": ctype,
                        "text": (chunk.get("text") or "").strip(),
                        "start": round(start, 4),
                        "end": round(start + dur, 4),
                    })
            if not audio:
                raise RuntimeError("Edge TTS returned empty audio stream")
            return bytes(audio), boundaries
        except Exception as e:
            last_err = e
            print(f"  Edge TTS attempt {attempt + 1}/3 failed: {e}")
            if attempt < 2:
                await asyncio.sleep(2 * (attempt + 1))
    raise RuntimeError(f"Edge TTS failed after 3 attempts: {last_err}")


async def main_async() -> None:
    if len(sys.argv) < 4:
        raise SystemExit(
            "Usage: python3 edge_tts_gen.py <text_file> <output_mp3> <boundaries_json> [voice] [rate]"
        )

    text_path = Path(sys.argv[1])
    out_mp3 = Path(sys.argv[2])
    out_boundaries = Path(sys.argv[3])
    voice = (sys.argv[4] if len(sys.argv) > 4 and sys.argv[4].strip() else os.getenv("TTS_VOICE") or DEFAULT_VOICE).strip()
    rate = (sys.argv[5] if len(sys.argv) > 5 and sys.argv[5].strip() else os.getenv("TTS_RATE") or DEFAULT_RATE).strip()

    full_text = text_path.read_text(encoding="utf-8").strip()
    if not full_text:
        raise SystemExit("ERROR: Voiceover text is empty")

    chunks = split_chunks(full_text, MAX_CHARS)
    print(f"Edge TTS: voice={voice}, rate={rate}, {len(full_text)} chars → {len(chunks)} chunk(s)")

    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    out_boundaries.parent.mkdir(parents=True, exist_ok=True)

    all_audio: list[bytes] = []
    all_boundaries: list[dict] = []
    time_offset = 0.0

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for idx, chunk in enumerate(chunks, 1):
            print(f"  Synthesizing chunk {idx}/{len(chunks)} ({len(chunk)} chars)...")
            audio_bytes, boundaries = await synthesize_chunk(chunk, voice, rate)
            all_audio.append(audio_bytes)

            chunk_mp3 = tmp / f"chunk_{idx}.mp3"
            chunk_mp3.write_bytes(audio_bytes)
            chunk_dur = get_mp3_duration(chunk_mp3)
            if chunk_dur <= 0 and boundaries:
                chunk_dur = boundaries[-1]["end"]

            for b in boundaries:
                all_boundaries.append({
                    "type": b["type"],
                    "text": b["text"],
                    "start": round(b["start"] + time_offset, 4),
                    "end": round(b["end"] + time_offset, 4),
                })

            print(f"  chunk {idx}: OK ({len(audio_bytes)//1024}KB, {chunk_dur:.2f}s, {len(boundaries)} boundaries)")
            time_offset += chunk_dur

    out_mp3.write_bytes(b"".join(all_audio))
    total_duration = get_mp3_duration(out_mp3)
    if total_duration <= 0:
        total_duration = time_offset

    payload = {
        "voice": voice,
        "rate": rate,
        "duration": round(total_duration, 3),
        "boundaries": all_boundaries,
    }
    out_boundaries.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Edge TTS saved: {out_mp3} ({out_mp3.stat().st_size//1024}KB, {total_duration:.2f}s, {len(all_boundaries)} boundaries)")


if __name__ == "__main__":
    asyncio.run(main_async())
