#!/usr/bin/env python3
"""
generate_scenes.py — Article text → scenes_plan.json via Google Gemini (or Kyma / OpenRouter fallback)

Usage:
  python3 generate_scenes.py <script_path> <output_dir> [brand_name] [brand_tagline]
"""

import sys, json, os, re, time
from pathlib import Path
from datetime import datetime

try:
    import requests
    from dotenv import load_dotenv
except ImportError:
    import subprocess
    subprocess.run([sys.executable, "-m", "pip", "install", "requests", "python-dotenv", "-q"])
    import requests
    from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or "").strip()
KYMA_API_KEY = (os.getenv("KYMA_API_KEY") or "").strip()
OPENROUTER_API_KEY = (os.getenv("OPENROUTER_API_KEY") or "").strip()
GEMINI_MODEL = (os.getenv("GEMINI_MODEL") or "").strip()

if GEMINI_API_KEY:
    PROVIDER = "gemini"
    default_gemini_models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]
    MODELS = list(dict.fromkeys(([GEMINI_MODEL] if GEMINI_MODEL else []) + default_gemini_models))
    API_KEY = GEMINI_API_KEY
    API_BASE = "https://generativelanguage.googleapis.com/v1beta"
elif OPENROUTER_API_KEY:
    PROVIDER = "openrouter"
    MODELS = ["google/gemini-2.5-flash", "anthropic/claude-3.5-sonnet"]
    API_KEY = OPENROUTER_API_KEY
    API_BASE = "https://openrouter.ai/api/v1"
elif KYMA_API_KEY:
    PROVIDER = "kyma"
    MODELS = ["deepseek-v3", "gemini-2.5-flash"]
    API_KEY = KYMA_API_KEY
    API_BASE = "https://kymaapi.com/v1"
else:
    raise SystemExit("ERROR: GEMINI_API_KEY (or KYMA_API_KEY / OPENROUTER_API_KEY) not set")

script_path = Path(sys.argv[1])
output_dir = Path(sys.argv[2])
brand_name = sys.argv[3] if len(sys.argv) > 3 and sys.argv[3].strip() else "GENFUL"
brand_tagline = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4].strip() else "Tin tức nổi bật"

# Cap at 3500 chars — enough for 8-12 scenes, avoids slow LLM responses
raw = script_path.read_text(encoding="utf-8").strip()
script_text = raw[:3500] + ("\n[...article continues]" if len(raw) > 3500 else "")
slug = output_dir.name
today = datetime.now().strftime("%d.%m.%Y")

SYSTEM_PROMPT = """You are a Vietnamese news video producer and visual art director. Given a news article (in Vietnamese or English), create:
1. A complete Vietnamese voiceover narration (natural, engaging, conversational, suitable for TTS)
2. A cohesive "visual_style" bible tailored to the article's topic so every generated scene image looks consistent
3. A scene plan with 10-12 visual scenes matching the narration, each with an English "image_prompt" depicting that exact scene

Output ONLY valid JSON — no markdown, no explanation."""

USER_PROMPT = f"""Article:
{script_text}

Brand: {brand_name}
Date: {today}

Return a JSON object with these exact fields:

1. "voiceover_vi": string — Vietnamese narration, 180-220 words, conversational tone suitable for TTS. Hook the audience in the first sentence. Cover key facts accurately. End with a call to follow {brand_name}.

2. "visual_style": string — ONE consistent English art-direction style matched to the article topic (20-35 words). Examples:
   - Politics / society / policy news: "editorial documentary photography, realistic lighting, crisp cinematic depth of field, muted navy and warm gold palette, ultra clean, no text, no watermark"
   - Tech / AI / cybersecurity: "cinematic dark editorial 3D tech illustration, dramatic indigo and violet lighting, sleek minimalist framing, 4k, no text, no watermark"
   - Business / finance / economy: "modern financial magazine editorial photography, crisp architectural lighting, deep slate with emerald and gold highlights, no text, no watermark"

3. "scenes_plan": array of 10-12 scene objects. Structure MUST follow this pattern for maximum visual impact:
   - Scene 1: "hero" — bold headline that hooks immediately
   - Scene 2: "stat" OR "leakList" — a striking number or reveal list
   - Scene 3: "question" — the core tension/mystery
   - Scene 4-7: mix of "attackChain", "quote", "leakList", "steps" — tell the story
   - Scene 8-9: "quote" + "question" — build drama
   - Scene 10-11: "steps" OR "stat" — key takeaway
   - Last scene: "cta"

Each scene object:
   - "type": one of hero/stat/question/attackChain/leakList/quote/steps/cta
   - "start_keyword": unique Vietnamese phrase copied verbatim from voiceover_vi (lowercase, 3-6 words)
   - "image_prompt": (REQUIRED for all scenes EXCEPT "cta") concise English visual description (20-35 words) depicting the SPECIFIC subject, action, and setting of THIS scene so the image matches its content. Never ask for text, labels, numbers, logos, or watermarks inside the image.
   - "image_motion": (for all scenes EXCEPT "cta") one of "zoomIn", "zoomOut", "panLeft", "panRight", "cardPop" — vary between consecutive scenes.
   - Type-specific props (ALL required):

hero: {{"headline": "Bold Vietnamese headline, max 7 words", "subheadline": "Compelling Vietnamese subtitle"}}
stat: {{"value": "Big number or percentage e.g. 90 PHÚT", "label": "Short Vietnamese context", "subLabel": "Additional detail"}}
question: {{"question": "Intriguing Vietnamese question ending with ?"}}
quote: {{"text": "Impactful Vietnamese quote", "author": "Real person or organization name"}}
attackChain: {{"title": "Vietnamese title", "steps": [{{"label": "step name", "detail": "explanation", "icon": "warning"}}]}}
leakList: {{"title": "Vietnamese title", "items": [{{"label": "item name", "value": "detail or number"}}]}}
steps: {{"title": "Vietnamese title", "steps": [{{"label": "step name", "detail": "explanation"}}]}}
cta: {{"brand": "{brand_name}", "prompt": "Theo dõi {brand_name} để không bỏ lỡ!"}}

Valid icons for attackChain steps: warning, clock, lock, key, chart, database, cloud, money, agent, hacker

Last scene MUST be "cta".

Also include: "slug": "{slug}", "breaking_label": "BREAKING", "date_label": "{today}", "brand_name": "{brand_name}", "brand_tagline": "{brand_tagline}", "ticker_items": []"""


def _extract_http_error(resp: requests.Response) -> str:
    try:
        body = resp.json()
        if isinstance(body, dict):
            err = body.get("error")
            if isinstance(err, dict):
                return err.get("message") or str(err)[:200]
            if isinstance(err, str):
                return err[:200]
            return body.get("message") or resp.text[:200]
    except Exception:
        pass
    return resp.text[:200].strip()


def call_gemini(model: str, max_tokens: int = 8192) -> str:
    print(f"  Trying Gemini ({model}, max_tokens={max_tokens})...")
    resp = requests.post(
        f"{API_BASE}/models/{model}:generateContent",
        headers={
            "x-goog-api-key": API_KEY,
            "Content-Type": "application/json",
        },
        json={
            "systemInstruction": {
                "parts": [{"text": SYSTEM_PROMPT}],
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": USER_PROMPT}],
                }
            ],
            "generationConfig": {
                "temperature": 0.3,
                "maxOutputTokens": max_tokens,
                "responseMimeType": "application/json",
            },
        },
        timeout=180,
    )
    if not resp.ok:
        detail = _extract_http_error(resp)
        raise requests.exceptions.HTTPError(
            f"HTTP {resp.status_code} ({detail})",
            response=resp,
        )
    data = resp.json()
    candidates = data.get("candidates") or []
    if not candidates:
        block_reason = data.get("promptFeedback", {}).get("blockReason", "no candidates")
        raise ValueError(f"Gemini returned no candidates ({block_reason})")
    cand = candidates[0]
    finish = cand.get("finishReason", "")
    parts = cand.get("content", {}).get("parts", [])
    text = "".join(
        p.get("text", "") for p in parts if "text" in p and not p.get("thought")
    ).strip()
    if finish == "MAX_TOKENS":
        print(f"  WARNING: {model} hit MAX_TOKENS — JSON may be truncated")
    if not text:
        raise ValueError(f"Gemini returned empty text (finishReason={finish})")
    return text


def call_openai_compat(model: str, max_tokens: int = 5000) -> str:
    print(f"  Trying {PROVIDER} ({model}, max_tokens={max_tokens})...")
    resp = requests.post(
        f"{API_BASE}/chat/completions",
        headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": USER_PROMPT},
            ],
            "temperature": 0.3,
            "max_tokens": max_tokens,
        },
        timeout=180,
    )
    if not resp.ok:
        detail = _extract_http_error(resp)
        raise requests.exceptions.HTTPError(
            f"HTTP {resp.status_code} ({detail})",
            response=resp,
        )
    data = resp.json()
    finish = data["choices"][0].get("finish_reason", "")
    text = data["choices"][0]["message"]["content"].strip()
    if finish == "length":
        print(f"  WARNING: {model} hit token limit — JSON may be truncated")
    return text


def call_llm(model: str) -> str:
    if PROVIDER == "gemini":
        return call_gemini(model)
    return call_openai_compat(model)


def try_repair_json(raw: str) -> dict:
    """Try increasingly aggressive fixes for truncated/invalid JSON."""
    # 1. Strip markdown fences
    text = re.sub(r"^```(?:json)?\s*\n?", "", raw)
    text = re.sub(r"\n?\s*```\s*$", "", text).strip()

    # 2. Extract largest {...} block
    m = re.search(r'\{[\s\S]*\}', text)
    if m:
        text = m.group(0)

    # 3. Try as-is
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # 4. Truncated: close all open brackets/strings
    fixed = text
    # Close open string if last char is mid-string
    if fixed.count('"') % 2 == 1:
        fixed += '"'
    # Count unmatched braces/brackets
    depth_brace = fixed.count('{') - fixed.count('}')
    depth_bracket = fixed.count('[') - fixed.count(']')
    # Close inner arrays first, then objects
    fixed += ']' * max(0, depth_bracket) + '}' * max(0, depth_brace)

    try:
        return json.loads(fixed)
    except json.JSONDecodeError:
        pass

    # 5. Last resort: close at last complete scene object
    last_brace = text.rfind('},')
    if last_brace > 0:
        trimmed = text[:last_brace + 1]
        depth_b = trimmed.count('{') - trimmed.count('}')
        depth_arr = trimmed.count('[') - trimmed.count(']')
        trimmed += ']' * max(0, depth_arr) + '}' * max(0, depth_b)
        try:
            return json.loads(trimmed)
        except json.JSONDecodeError:
            pass

    raise ValueError(f"Cannot parse JSON. First 300 chars:\n{raw[:300]}")


# Try each model with retry on timeout / transient 429 & 503
content = None
errors = []
for model in MODELS:
    for attempt in range(2):
        try:
            content = call_llm(model)
            print(f"  {model} OK (attempt {attempt+1}), {len(content)} chars")
            break
        except requests.exceptions.Timeout:
            wait = "retrying..." if attempt == 0 else "skipping"
            print(f"  {model} timed out (attempt {attempt+1}), {wait}")
            if attempt == 0:
                time.sleep(3)
            else:
                errors.append(f"{model}: timeout")
        except requests.exceptions.HTTPError as e:
            status = getattr(e.response, "status_code", None)
            print(f"  {model} HTTP error: {e}")
            if status in (429, 503) and attempt == 0:
                print(f"  {model} transient HTTP {status}, retrying in 3s...")
                time.sleep(3)
                continue
            errors.append(f"{model}: {e}")
            break
        except (requests.exceptions.RequestException, ValueError) as e:
            print(f"  {model} error: {e}")
            errors.append(f"{model}: {e}")
            break
    if content:
        break

if not content:
    detail = " | ".join(errors[-2:]) if errors else "Check API key and try again."
    raise SystemExit(f"All {PROVIDER} LLM models failed: {detail}")

try:
    scenes_plan = try_repair_json(content)
except ValueError as e:
    raise SystemExit(str(e))

# Validate required fields
if not scenes_plan.get("voiceover_vi"):
    raise SystemExit("LLM output missing 'voiceover_vi' field. Try again.")
if not scenes_plan.get("scenes_plan"):
    raise SystemExit("LLM output missing 'scenes_plan' array. Try again.")

# Ensure scenes_plan is a list (sometimes LLM nests it wrong)
sp = scenes_plan["scenes_plan"]
if isinstance(sp, dict):
    sp = list(sp.values())
    scenes_plan["scenes_plan"] = sp

# Ensure last scene is always cta
scenes_list = scenes_plan["scenes_plan"]
if scenes_list and scenes_list[-1].get("type") != "cta":
    scenes_list.append({
        "type": "cta",
        "start_keyword": "",
        "brand": brand_name,
    })

# Fill required meta fields with defaults
scenes_plan.setdefault("slug", slug)
scenes_plan.setdefault("breaking_label", "")
scenes_plan.setdefault("date_label", today)
scenes_plan.setdefault("brand_name", brand_name)
scenes_plan.setdefault("brand_tagline", "")
scenes_plan.setdefault("ticker_items", [])
scenes_plan.setdefault(
    "visual_style",
    "editorial news photography, realistic cinematic lighting, clean composition, dark moody contrast, no text, no watermark",
)

out_path = output_dir / "scenes_plan.json"
out_path.write_text(json.dumps(scenes_plan, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"scenes_plan written → {out_path} ({len(scenes_list)} scenes, voiceover {len(scenes_plan['voiceover_vi'])} chars)")
