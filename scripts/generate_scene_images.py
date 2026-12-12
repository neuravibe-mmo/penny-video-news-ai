#!/usr/bin/env python3
"""generate_scene_images.py — Generate style-consistent images for each video scene.

Reads `scenes_plan.json` (with global `visual_style` + per-scene `image_prompt`),
generates scene images via the configured Gemini Image API endpoint, and writes
`scene_images.json` for `build_props.py` and Remotion.

Default image endpoint:
  POST https://neuravibemmo.dpdns.org/api/gemini2api/generate-image
  {
    "model": "gemini-flash",
    "prompt": "<prompt>",
    "aspect_ratio": "4:3",
    "size": "1K",
    "n": 1,
    "response_format": "b64_json"
  }

Fallback: If a scene fails to generate, falls back gracefully to downloaded
article images from Step 1 (`--article-images`) so rendering never fails.

Usage:
  python3 generate_scene_images.py \\
    --plan <scenes_plan.json> \\
    --out-dir <job_dir/images> \\
    --remotion-media-dir <remotion-studio/public/media> \\
    --slug <slug> \\
    --manifest <job_dir/scene_images.json> \\
    [--article-images <job_dir/images.json>]
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import shutil
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import requests
from dotenv import load_dotenv

load_dotenv()

IMAGE_API_URL = (
    os.getenv("IMAGE_API_URL")
    or "https://neuravibemmo.dpdns.org/api/gemini2api/generate-image"
).strip()
IMAGE_API_KEY = (os.getenv("IMAGE_API_KEY") or "").strip()
IMAGE_API_MODEL = (os.getenv("IMAGE_API_MODEL") or "gemini-flash").strip()
IMAGE_ASPECT_RATIO = (os.getenv("IMAGE_ASPECT_RATIO") or "4:3").strip()
IMAGE_SIZE = (os.getenv("IMAGE_SIZE") or "1K").strip()
IMAGE_PROVIDER = (os.getenv("IMAGE_PROVIDER") or "auto").strip().lower()
MAX_SCENE_IMAGES = int(os.getenv("MAX_SCENE_IMAGES") or "12")
IMAGE_CONCURRENCY = max(1, min(4, int(os.getenv("IMAGE_CONCURRENCY") or "2")))

MOTIONS = ["zoomIn", "panRight", "zoomOut", "panLeft", "cardPop"]
DENSE_SCENE_TYPES = {"steps", "attackChain", "leakList", "marketListing"}

_lock = threading.Lock()
_disabled_reason: str | None = None


def disable_api(reason: str) -> None:
    global _disabled_reason
    with _lock:
        if _disabled_reason is None:
            _disabled_reason = reason
            print(f"  [image] Disabling image API: {reason}")


def is_api_disabled() -> bool:
    with _lock:
        return _disabled_reason is not None


def build_prompt(visual_style: str, scene: dict, region_context: str = "", setting_rule: str = "") -> str:
    """Compose a subject-first, region-consistent, realistic, text-free English image prompt."""
    raw_prompt = (scene.get("image_prompt") or "").strip()
    if not raw_prompt:
        pieces = []
        for k in ("headline", "subheadline", "title", "question", "text", "label", "subLabel"):
            v = scene.get(k)
            if isinstance(v, str) and v.strip():
                pieces.append(v.strip())
        topic = "; ".join(pieces[:2]) or "modern newsroom editorial scene"
        raw_prompt = f"Realistic documentary news photograph illustrating: {topic}"

    rc = (region_context or "").strip().lower()
    rule = (setting_rule or "").strip()
    if rc == "vietnam":
        region_clause = (
            rule
            or "All people MUST be authentic Vietnamese people (Southeast Asian/Vietnamese appearance, dark hair); "
               "authentic modern Vietnam setting (Hanoi/Ho Chi Minh City). Strictly NO Western or Caucasian people."
        )
        # Double-reinforce anti-Caucasian constraint for domestic Vietnam stories
        if "caucasian" not in region_clause.lower() and "western" not in region_clause.lower():
            region_clause += " Strictly NO Western or Caucasian people."
    elif rule:
        region_clause = rule
    else:
        region_clause = ""

    style = (
        visual_style.strip()
        or "candid editorial photojournalism, natural realistic lighting, 35mm documentary lens, clean color grading"
    )
    # Put the concrete scene subject FIRST, followed immediately by region/casting lock, then photography style
    parts = [raw_prompt]
    if region_clause:
        parts.append(f"Region & people constraint: {region_clause}")
    parts.append(f"Photography style: {style}")
    parts.append(
        f"Clean {IMAGE_ASPECT_RATIO} editorial framing, natural real-world details, "
        f"no glowing sci-fi orbs, absolutely no text, no letters, no numbers, no logos, no watermark."
    )
    return ". ".join(p.rstrip(".") for p in parts if p) + "."


def _detect_image_ext(raw: bytes, content_type: str = "") -> str:
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if raw[:3] == b"\xff\xd8\xff":
        return "jpg"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    ct = (content_type or "").lower()
    if "png" in ct:
        return "png"
    if "webp" in ct:
        return "webp"
    return "jpg"


def generate_via_api(prompt: str) -> tuple[bytes, str] | None:
    """Call the configured Gemini image generation endpoint with retry on transient errors."""
    if not IMAGE_API_URL or is_api_disabled():
        return None

    headers = {"Content-Type": "application/json"}
    if IMAGE_API_KEY:
        headers["Authorization"] = f"Bearer {IMAGE_API_KEY}"

    payload = {
        "model": IMAGE_API_MODEL,
        "prompt": prompt,
        "aspect_ratio": IMAGE_ASPECT_RATIO,
        "size": IMAGE_SIZE,
        "n": 1,
        "response_format": "b64_json",
    }

    for attempt in range(2):
        try:
            resp = requests.post(IMAGE_API_URL, headers=headers, json=payload, timeout=120)
            if resp.ok:
                ct = (resp.headers.get("content-type") or "").lower()
                if "image/" in ct and resp.content:
                    return resp.content, _detect_image_ext(resp.content, ct)

                body = resp.json()
                items = body.get("data") if isinstance(body, dict) else None
                if isinstance(items, list) and items:
                    first = items[0]
                    b64 = first.get("b64_json") or ""
                    if b64:
                        if "," in b64[:60] and b64.startswith("data:"):
                            b64 = b64.split(",", 1)[1]
                        raw = base64.b64decode(b64)
                        if len(raw) > 1000:
                            return raw, _detect_image_ext(raw)
                    img_url = first.get("url") or ""
                    if img_url:
                        img_r = requests.get(img_url, timeout=30)
                        if img_r.ok and len(img_r.content) > 1000:
                            return img_r.content, _detect_image_ext(img_r.content, img_r.headers.get("content-type", ""))
                print(f"  [gemini2api] unexpected response shape (attempt {attempt + 1})")
            elif resp.status_code in (401, 402, 403):
                disable_api(f"HTTP {resp.status_code} ({resp.text[:160].strip()})")
                return None
            elif resp.status_code in (429, 500, 502, 503, 504) and attempt == 0:
                print(f"  [gemini2api] HTTP {resp.status_code}, retrying in 3s...")
                time.sleep(3)
                continue
            else:
                print(f"  [gemini2api] HTTP {resp.status_code}: {resp.text[:180].strip()}")
                return None
        except requests.exceptions.Timeout:
            if attempt == 0:
                print("  [gemini2api] timeout, retrying in 3s...")
                time.sleep(3)
                continue
            print("  [gemini2api] timed out")
            return None
        except Exception as e:
            print(f"  [gemini2api] error: {e}")
            return None
    return None


def download_article_images(article_images_path: Path | None, out_dir: Path, remotion_media_dir: Path, slug: str) -> list[dict]:
    """Download extracted article photos locally as fallback if API fails for any scene."""
    if not article_images_path or not article_images_path.exists():
        return []
    try:
        raw_list = json.loads(article_images_path.read_text(encoding="utf-8"))
    except Exception:
        return []
    if not isinstance(raw_list, list):
        return []

    downloaded: list[dict] = []
    for idx, entry in enumerate(raw_list[:8], 1):
        url = entry.get("url") if isinstance(entry, dict) else str(entry)
        cap = entry.get("caption", "") if isinstance(entry, dict) else ""
        if not url or not url.startswith("http"):
            continue
        try:
            r = requests.get(
                url,
                timeout=15,
                headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"},
            )
            ct = (r.headers.get("content-type") or "").lower()
            if not r.ok or "image" not in ct or len(r.content) < 8_000:
                continue
            ext = _detect_image_ext(r.content, ct)
            fname = f"article-{idx:02d}.{ext}"
            local_file = out_dir / fname
            local_file.write_bytes(r.content)

            remotion_name = f"{slug}-{fname}"
            shutil.copy2(local_file, remotion_media_dir / remotion_name)
            downloaded.append({
                "public_url": f"/output/{slug}/images/{fname}",
                "remotion_path": f"media/{remotion_name}",
                "caption": cap,
            })
        except Exception as e:
            print(f"  [article-img {idx}] skip ({e})")
    return downloaded


def describe_scene_short(scene: dict, idx: int) -> str:
    st = scene.get("type", "scene")
    label = (
        scene.get("headline")
        or scene.get("title")
        or scene.get("question")
        or scene.get("label")
        or scene.get("text")
        or ""
    )
    label = str(label).strip()
    if len(label) > 65:
        label = label[:62] + "…"
    return f"Cảnh {idx + 1} ({st}){': ' + label if label else ''}"


def main() -> None:
    p = argparse.ArgumentParser(description="Generate AI scene images for NewsShare video")
    p.add_argument("--plan", required=True, type=Path)
    p.add_argument("--out-dir", required=True, type=Path)
    p.add_argument("--remotion-media-dir", required=True, type=Path)
    p.add_argument("--slug", required=True)
    p.add_argument("--manifest", required=True, type=Path)
    p.add_argument("--article-images", type=Path, default=None)
    args = p.parse_args()

    plan = json.loads(args.plan.read_text(encoding="utf-8"))
    visual_style = (plan.get("visual_style") or "").strip()
    region_context = (plan.get("region_context") or "").strip().lower()
    setting_rule = (plan.get("setting_ethnicity_rule") or "").strip()
    scenes_plan = plan.get("scenes_plan") or []

    args.out_dir.mkdir(parents=True, exist_ok=True)
    args.remotion_media_dir.mkdir(parents=True, exist_ok=True)

    targets: list[tuple[int, dict]] = [
        (i, sc) for i, sc in enumerate(scenes_plan) if sc.get("type") != "cta"
    ][:MAX_SCENE_IMAGES]

    use_api = IMAGE_PROVIDER not in ("off", "none", "article") and bool(IMAGE_API_URL)
    print(
        f"Scene images: {len(targets)} target scene(s), region={region_context or 'auto'}, model={IMAGE_API_MODEL}, "
        f"ratio={IMAGE_ASPECT_RATIO}, size={IMAGE_SIZE}, concurrency={IMAGE_CONCURRENCY}"
    )

    results_by_idx: dict[int, dict] = {}

    def worker(idx: int, sc: dict) -> tuple[int, dict | None]:
        prompt = build_prompt(visual_style, sc, region_context, setting_rule)
        motion = sc.get("image_motion") if sc.get("image_motion") in MOTIONS else MOTIONS[idx % len(MOTIONS)]
        res = generate_via_api(prompt)
        if not res:
            return idx, None
        img_bytes, ext = res
        fname = f"scene-{idx + 1:02d}.{ext}"
        out_file = args.out_dir / fname
        out_file.write_bytes(img_bytes)

        remotion_name = f"{args.slug}-{fname}"
        shutil.copy2(out_file, args.remotion_media_dir / remotion_name)
        # 4:3 images look crisp as a floating card on hero, and cinematic full-bleed backdrop on other scenes
        st = sc.get("type", "")
        layout = "card" if st == "hero" else "backdrop"
        print(f"  scene {idx + 1} ({st}): OK ({len(img_bytes)//1024}KB, {ext})")
        return idx, {
            "scene_index": idx,
            "scene_type": st,
            "prompt": prompt,
            "motion": motion,
            "layout": layout,
            "source": f"ai:{IMAGE_API_MODEL}",
            "public_url": f"/output/{args.slug}/images/{fname}",
            "remotion_path": f"media/{remotion_name}",
            "caption": describe_scene_short(sc, idx),
        }

    if use_api and targets:
        with ThreadPoolExecutor(max_workers=IMAGE_CONCURRENCY) as pool:
            futs = [pool.submit(worker, i, sc) for i, sc in targets]
            for fut in as_completed(futs):
                i, item = fut.result()
                if item:
                    results_by_idx[i] = item

    ai_count = len(results_by_idx)
    fallback_count = 0

    # Fallback to article photos only for scenes that failed AI image generation
    missing = [(i, sc) for i, sc in targets if i not in results_by_idx]
    if missing and IMAGE_PROVIDER not in ("off", "none"):
        article_imgs = download_article_images(args.article_images, args.out_dir, args.remotion_media_dir, args.slug)
        if article_imgs:
            print(f"  Fallback: assigning {len(article_imgs)} article image(s) for {len(missing)} missing scene(s)")
            for pos, (idx, sc) in enumerate(missing):
                art = article_imgs[pos % len(article_imgs)]
                motion = sc.get("image_motion") if sc.get("image_motion") in MOTIONS else MOTIONS[idx % len(MOTIONS)]
                st = sc.get("type", "")
                layout = "card" if st == "hero" else "backdrop"
                results_by_idx[idx] = {
                    "scene_index": idx,
                    "scene_type": st,
                    "prompt": build_prompt(visual_style, sc, region_context, setting_rule),
                    "motion": motion,
                    "layout": layout,
                    "source": "article",
                    "public_url": art["public_url"],
                    "remotion_path": art["remotion_path"],
                    "caption": describe_scene_short(sc, idx) + (f" · {art['caption'][:50]}" if art.get("caption") else ""),
                }
                fallback_count += 1

    items = [results_by_idx[i] for i in sorted(results_by_idx.keys())]
    warnings = [_disabled_reason] if _disabled_reason else []
    provider_used = items[0]["source"] if items else "none"

    manifest = {
        "region_context": region_context,
        "setting_ethnicity_rule": setting_rule,
        "visual_style": visual_style,
        "provider_used": provider_used,
        "ai_count": ai_count,
        "fallback_count": fallback_count,
        "total_scenes": len(targets),
        "warnings": warnings,
        "items": items,
    }
    args.manifest.parent.mkdir(parents=True, exist_ok=True)
    args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Scene images manifest written → {args.manifest} "
        f"(AI={ai_count}, article_fallback={fallback_count}, total={len(items)}/{len(targets)})"
    )


if __name__ == "__main__":
    main()
