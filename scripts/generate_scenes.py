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
    default_gemini_models = ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-flash-latest"]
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

SYSTEM_PROMPT = """You are a Vietnamese news video producer and documentary photo editor. Given a news article (in Vietnamese or English), create:
1. A complete Vietnamese voiceover narration (natural, engaging, conversational, suitable for TTS)
2. Geographic classification ("region_context": "vietnam" | "international" | "mixed") and "setting_ethnicity_rule" so all people and locations accurately match whether the story takes place in Vietnam or abroad
3. A cohesive realistic "visual_style" matched to the article's genre (photojournalism / documentary photography)
4. A scene plan with 10-12 visual scenes matching the narration, where EVERY scene (except "cta") has a concrete, real-world English "image_prompt" depicting the EXACT topic, people, places, or real-world metaphor of that scene.

Output ONLY valid JSON — no markdown, no explanation."""

USER_PROMPT = f"""Article:
{script_text}

Brand: {brand_name}
Date: {today}

Return a JSON object with these exact fields:

1. "voiceover_vi": string — Vietnamese narration, 180-220 words, conversational tone suitable for TTS. Hook the audience in the first sentence. Cover key facts accurately. End with a call to follow {brand_name}.

2. "region_context": one of "vietnam", "international", or "mixed"
   - "vietnam": events, organizations, officials, citizens, companies, or projects are in Vietnam (e.g. Vietnamese ministries, provinces, cities, domestic businesses, Vietnamese law/society).
   - "international": events take place outside Vietnam (e.g. US, Europe, China, Japan, global tech giants like Nvidia/Meta/OpenAI/Anthropic).
   - "mixed": explicitly involves both Vietnamese and foreign parties/locations.

3. "setting_ethnicity_rule": string (15-30 words in English) locking the nationality/ethnicity of people and real-world architecture across the video:
   - If "vietnam": "All people MUST be authentic Vietnamese people (Vietnamese facial features, dark hair, Vietnamese office/government/site attire); all settings MUST be authentic modern Vietnam (Hanoi/Ho Chi Minh City). No Western or Caucasian people."
   - If "international": name the exact country/region from the article (e.g. "American tech executives and engineers in Silicon Valley, California, modern US corporate and conference environments").
   - If "mixed": specify which scenes show Vietnamese people/Vietnam and which show international figures/locations.

4. "visual_style": string — ONE concise, realistic English photojournalism/documentary style matched to the article topic (15-25 words). Keep it grounded in real photography (NOT sci-fi/cyberpunk/abstract 3D):
   - Tech / AI / Business news: "candid editorial photojournalism, natural modern lighting, 35mm documentary lens, shallow depth of field, authentic real-world settings, clean color grading"
   - Politics / Economy / Society news: "documentary press photography, realistic natural light, 35mm editorial lens, crisp real-world architecture and human moments, muted film tones"
   - Science / Health / Education news: "authentic magazine documentary photography, clean natural daylight, realistic environments and human subjects, crisp editorial framing"

5. "scenes_plan": array of 10-12 scene objects. Structure MUST follow this pattern:
   - Scene 1: "hero" — bold headline that hooks immediately
   - Scene 2: "stat" OR "leakList" — a striking number or reveal list
   - Scene 3: "question" — the core tension/mystery
   - Scene 4-7: mix of "attackChain", "quote", "leakList", "steps" — tell the story
   - Scene 8-9: "quote" + "question" — build drama
   - Scene 10-11: "steps" OR "stat" — key takeaway
   - Last scene: "cta"

CRITICAL RULES for "image_prompt" (REQUIRED on EVERY scene except "cta"):
- Must be in English (25-40 words), describing a CONCRETE, TANGIBLE, REAL-WORLD PHOTOGRAPHIC SCENE directly illustrating the specific people, organizations, objects, locations, or real-world comparisons mentioned in THIS scene.
- STRICT REGION CONSISTENCY:
  * If "region_context" is "vietnam", EVERY scene with people or locations MUST explicitly state "Vietnamese" people (e.g., "a Vietnamese male civil engineer", "Vietnamese government officials in a Hanoi meeting hall", "Vietnamese site inspectors wearing yellow hard hats") and authentic Vietnamese locations/architecture. NEVER leave ethnicity unspecified (otherwise the image generator defaults to Western faces!).
  * If "region_context" is "international", explicitly state the true nationality and country from the article (e.g., "American tech executives in Silicon Valley", "European regulators in Brussels").
- STRICTLY FORBIDDEN: glowing purple/blue orbs, floating neon brains, abstract digital spheres, sci-fi humanoid robots, cyberpunk neon corridors, or generic glowing networks.
- VARY setting & camera shot across consecutive scenes (wide architectural shot, candid medium portrait, close-up hands/details, press conference, office boardroom, lab, street/cityscape) so no two adjacent scenes look alike.
- NEVER request any text, words, numbers, logos, signs, or watermarks inside the image.

CRITICAL RULE for "start_keyword":
- MUST be an EXACT consecutive 3-5 word lowercase phrase copied verbatim from "voiceover_vi" in chronological order.

Each scene object MUST include "type", "start_keyword", "image_prompt" (except cta), "image_motion" (one of "zoomIn", "zoomOut", "panLeft", "panRight", "cardPop" — vary consecutively), and type-specific props:

hero: {{"type": "hero", "start_keyword": "...", "headline": "Bold Vietnamese headline, max 7 words", "subheadline": "Compelling Vietnamese subtitle", "image_prompt": "Concrete real-world press photo matching the headline...", "image_motion": "zoomIn"}}
stat: {{"type": "stat", "start_keyword": "...", "value": "Big number e.g. 90 PHÚT", "label": "Short Vietnamese context", "subLabel": "Additional detail", "image_prompt": "Concrete real-world photo illustrating this statistic...", "image_motion": "panRight"}}
question: {{"type": "question", "start_keyword": "...", "question": "Intriguing Vietnamese question ending with ?", "image_prompt": "Concrete real-world photo depicting the dilemma in this question...", "image_motion": "zoomOut"}}
quote: {{"type": "quote", "start_keyword": "...", "text": "Impactful Vietnamese quote", "author": "Real person or organization name", "image_prompt": "Concrete real-world photo of the speaker context or topic of this quote...", "image_motion": "panLeft"}}
attackChain: {{"type": "attackChain", "start_keyword": "...", "title": "Vietnamese title", "steps": [{{"label": "step name", "detail": "explanation", "icon": "warning"}}], "image_prompt": "Concrete real-world photo illustrating this chain of events...", "image_motion": "zoomIn"}}
leakList: {{"type": "leakList", "start_keyword": "...", "title": "Vietnamese title", "items": [{{"label": "item name", "value": "detail or number"}}], "image_prompt": "Concrete real-world photo illustrating these key findings...", "image_motion": "panRight"}}
steps: {{"type": "steps", "start_keyword": "...", "title": "Vietnamese title", "steps": [{{"label": "step name", "detail": "explanation"}}], "image_prompt": "Concrete real-world photo illustrating these concrete actions...", "image_motion": "zoomOut"}}
cta: {{"type": "cta", "start_keyword": "...", "brand": "{brand_name}", "prompt": "Theo dõi {brand_name} để không bỏ lỡ!"}}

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


def call_gemini(model: str, system_prompt: str = SYSTEM_PROMPT, user_prompt: str = USER_PROMPT, max_tokens: int = 8192) -> str:
    print(f"  Trying Gemini ({model}, max_tokens={max_tokens})...")
    resp = requests.post(
        f"{API_BASE}/models/{model}:generateContent",
        headers={
            "x-goog-api-key": API_KEY,
            "Content-Type": "application/json",
        },
        json={
            "systemInstruction": {
                "parts": [{"text": system_prompt}],
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user_prompt}],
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


def call_openai_compat(model: str, system_prompt: str = SYSTEM_PROMPT, user_prompt: str = USER_PROMPT, max_tokens: int = 5000) -> str:
    print(f"  Trying {PROVIDER} ({model}, max_tokens={max_tokens})...")
    resp = requests.post(
        f"{API_BASE}/chat/completions",
        headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
        json={
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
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


def call_llm(model: str, system_prompt: str = SYSTEM_PROMPT, user_prompt: str = USER_PROMPT) -> str:
    if PROVIDER == "gemini":
        return call_gemini(model, system_prompt=system_prompt, user_prompt=user_prompt)
    return call_openai_compat(model, system_prompt=system_prompt, user_prompt=user_prompt)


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
scenes_plan.setdefault("region_context", "international")
scenes_plan.setdefault("setting_ethnicity_rule", "")
scenes_plan.setdefault(
    "visual_style",
    "candid editorial photojournalism, natural realistic lighting, 35mm documentary lens, authentic real-world settings, clean color grading",
)

# Normalize region_context
rc = str(scenes_plan.get("region_context") or "").strip().lower()
if rc not in ("vietnam", "international", "mixed"):
    rc = "vietnam" if "vietnam" in rc or "việt nam" in rc else "international"
scenes_plan["region_context"] = rc
if rc == "vietnam" and not (scenes_plan.get("setting_ethnicity_rule") or "").strip():
    scenes_plan["setting_ethnicity_rule"] = (
        "All people MUST be authentic Vietnamese people (Vietnamese facial features, dark hair, local Vietnamese attire); "
        "all buildings, offices, meeting halls, and streets MUST be authentic modern Vietnam. No Western or Caucasian people."
    )

# Safety net: if any non-CTA scenes are missing concrete image_prompts, fill them in one fast follow-up pass
missing_indices = [
    i for i, sc in enumerate(scenes_list)
    if sc.get("type") != "cta" and len((sc.get("image_prompt") or "").strip()) < 25
]
if missing_indices:
    print(f"  Filling missing image_prompt for {len(missing_indices)} scene(s)...")
    compact_scenes = [
        {"index": i, "type": scenes_list[i].get("type"), **{k: v for k, v in scenes_list[i].items() if k not in ("start_keyword", "image_prompt", "image_motion")}}
        for i in missing_indices
    ]
    img_sys = (
        "You are a documentary photo editor for a Vietnamese news channel. "
        "Write concrete, realistic, real-world English photojournalistic image prompts matching each scene's EXACT content and the article's geographic region. "
        "If the story is in Vietnam, every person MUST explicitly be Vietnamese and every location MUST be in Vietnam (NO Western/Caucasian people). "
        "STRICTLY FORBIDDEN: glowing purple/blue orbs, neon sci-fi brains, abstract spheres, humanoid robots, cyberpunk corridors, or any text/watermarks. "
        "Output ONLY valid JSON."
    )
    img_usr = (
        f"Region context: {rc}\nSetting & casting rule: {scenes_plan.get('setting_ethnicity_rule', '')}\n\n"
        f"Article summary:\n{script_text[:1800]}\n\n"
        f"Scenes needing concrete real-world photography prompts:\n{json.dumps(compact_scenes, ensure_ascii=False)}\n\n"
        f'Return JSON: {{"visual_style": "concise realistic photojournalism style", "items": [{{"index": 0, "image_prompt": "25-40 word concrete real-world photo description with explicit nationality/location matching region_context, no text", "image_motion": "zoomIn|zoomOut|panLeft|panRight|cardPop"}}]}}'
    )
    for model in MODELS:
        try:
            raw_fill = call_llm(model, system_prompt=img_sys, user_prompt=img_usr)
            filled = try_repair_json(raw_fill)
            if filled.get("visual_style"):
                scenes_plan["visual_style"] = filled["visual_style"]
            for it in filled.get("items", []):
                idx = it.get("index")
                if isinstance(idx, int) and 0 <= idx < len(scenes_list) and it.get("image_prompt"):
                    scenes_list[idx]["image_prompt"] = it["image_prompt"].strip()
                    if it.get("image_motion"):
                        scenes_list[idx]["image_motion"] = it["image_motion"].strip()
            print(f"  Filled image_prompts via {model}")
            break
        except Exception as e:
            print(f"  image_prompt fill [{model}] skipped: {e}")

with_prompts = sum(1 for sc in scenes_list if sc.get("type") != "cta" and (sc.get("image_prompt") or "").strip())
out_path = output_dir / "scenes_plan.json"
out_path.write_text(json.dumps(scenes_plan, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"scenes_plan written → {out_path} ({len(scenes_list)} scenes, {with_prompts} image_prompts, voiceover {len(scenes_plan['voiceover_vi'])} chars)")
