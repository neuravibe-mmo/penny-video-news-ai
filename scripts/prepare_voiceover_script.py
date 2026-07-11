#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# ///
"""Transform `script.txt` (human-authored) into `voiceover_script.txt` (TTS-friendly).

The output is meant to be fed to the VBee TTS skill so the synth voice reads
brand names naturally, and is also used by `build_props.py` as the `--script`
input so caption word counts stay aligned with the Whisper transcript.

## Rules

R1 — Split Pascal-/camelCase compound words that end in "AI" with a space:
    OpenAI       → Open AI
    VertexAI     → Vertex AI
    MidjourneyAI → Midjourney AI
    genAI        → gen AI

  Regex: `\\b([A-Za-z]*[a-z])AI\\b` → `\\1 AI`

  Requires at least one lowercase letter immediately before the final "AI"
  so we do not split all-caps acronyms that happen to contain the letters A-I
  (e.g. there is nothing to split in "API", "MAI", "AIAI"). Punctuation and
  whitespace after "AI" act as word boundaries, so trailing `.`, `?`, `!`, or
  a newline are all fine.

The rule is idempotent — running it on already-split text (e.g. "Open AI")
does nothing, which is why the orchestrator can always call this step even
when the source is already TTS-clean.

Usage:
    python prepare_voiceover_script.py \
      --input  workspace/.../script.txt \
      --output workspace/.../voiceover_script.txt
"""
from __future__ import annotations

import argparse
import re
from pathlib import Path

# R1 — Pascal-/camelCase "*AI" compound splitter.
AI_COMPOUND = re.compile(r"\b([A-Za-z]*[a-z])AI\b")


def transform(text: str) -> tuple[str, int]:
    """Apply all TTS-friendly rules. Returns (new_text, rule_hits)."""
    hits = 0

    def r1_sub(match: re.Match) -> str:
        nonlocal hits
        hits += 1
        return f"{match.group(1)} AI"

    new_text = AI_COMPOUND.sub(r1_sub, text)
    return new_text, hits


def main() -> int:
    p = argparse.ArgumentParser(description="script.txt → voiceover_script.txt")
    p.add_argument("--input", required=True, type=Path, help="Path to script.txt")
    p.add_argument("--output", required=True, type=Path, help="Path to voiceover_script.txt")
    args = p.parse_args()

    if not args.input.exists():
        print(f"ERROR: input not found: {args.input}")
        return 2

    raw = args.input.read_text(encoding="utf-8")
    out, r1_hits = transform(raw)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(out, encoding="utf-8")

    print(f"input:  {args.input}")
    print(f"output: {args.output}")
    print(f"R1 (AI-compound splits): {r1_hits}")
    print(f"char delta: {len(out) - len(raw):+d}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
