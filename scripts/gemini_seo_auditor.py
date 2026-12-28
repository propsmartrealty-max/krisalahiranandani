#!/usr/bin/env python3
"""
Gemini API SEO & Live Google Web Search Grounding Calibration Engine
Uses Google Gemini API with Google Search Grounding (`google_search` tool) to:
1. Benchmark live Google SERP visibility & competitor entities across Krisala x Hiranandani,
   Della Townships Pune, Eleva by Hiranandani Nagpur, and Pune Real Estate.
2. Audit core landing pages for E-E-A-T, Google Helpful Content compliance, and SERP CTR.
Reads GEMINI_API_KEY from environment or .env (never hardcoded).
"""

import html
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
REPORT_PATH = ROOT / "scripts" / "gemini_seo_report.md"
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
FALLBACK_MODEL = "gemini-3.5-flash-lite"

TARGET_PAGES = [
    "index.html",
    "krisala-hiranandani-township-hinjewadi-north.html",
    "della-townships-pune.html",
    "della-township.html",
    "della-racecourse.html",
    "eleva-hiranandani-nagpur.html",
    "pune-real-estate.html",
    "pune-micro-markets.html",
    "west-pune-real-estate.html",
    "everland.html",
    "everlyn.html",
    "arcadia.html",
    "icon.html",
    "colosseum.html",
    "krisala-hiranandani-2-bhk-hinjewadi.html",
    "krisala-hiranandani-3-bhk-hinjewadi.html",
]

SERP_MONITOR_QUERIES = [
    "Krisala Hiranandani Township North Hinjawadi Pune",
    "Della Townships Pune Della Racecourse Hinjewadi",
    "Eleva by Hiranandani Nagpur Krisala",
    "Pune real estate Hinjewadi North integrated townships 2026",
]


def load_dotenv():
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        s = line.strip()
        if s and not s.startswith("#") and "=" in s:
            k, v = s.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def extract_page_summary(rel_path: str) -> dict:
    p = ROOT / rel_path
    if not p.exists():
        return {}
    raw = p.read_text(encoding="utf-8", errors="ignore")
    tm = re.search(r"<title>(.*?)</title>", raw, re.S | re.I)
    dm = re.search(
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)["\']',
        raw,
        re.I,
    ) or re.search(
        r'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']description["\']',
        raw,
        re.I,
    )
    h1m = re.search(r"<h1[^>]*>(.*?)</h1>", raw, re.S | re.I)
    body_m = re.search(r"<body[^>]*>(.*)</body>", raw, re.S | re.I)
    body = body_m.group(1) if body_m else raw
    clean = re.sub(r"<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", body, flags=re.S | re.I)
    clean = html.unescape(re.sub(r"<[^>]+>", " ", clean))
    words = len(clean.split())
    return {
        "file": rel_path,
        "title": html.unescape(tm.group(1)).strip() if tm else "",
        "description": html.unescape(dm.group(1)).strip() if dm else "",
        "h1": re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h1m.group(1)))).strip() if h1m else "",
        "word_count": words,
        "schemas": len(re.findall(r"application/ld\+json", raw, re.I)),
    }


def _post_gemini(api_key: str, model: str, payload: dict) -> dict:
    endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    res = requests.post(endpoint, params={"key": api_key}, json=payload, timeout=60)
    res.raise_for_status()
    return res.json()


def call_gemini_grounded(api_key: str, prompt: str, use_search: bool = True) -> tuple:
    payload = {"contents": [{"parts": [{"text": prompt}]}]}
    if use_search:
        payload["tools"] = [{"google_search": {}}]

    models_to_try = [GEMINI_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"]
    # Deduplicate preserving order
    models_to_try = list(dict.fromkeys(models_to_try))

    last_err = None
    data = None
    used_model = GEMINI_MODEL
    search_used = use_search
    for m in models_to_try:
        try:
            data = _post_gemini(api_key, m, payload)
            used_model = m
            break
        except Exception as exc:
            last_err = exc
    if data is None and use_search:
        # Fallback cleanly without search tool if grounded search is unavailable
        payload.pop("tools", None)
        search_used = False
        data = _post_gemini(api_key, models_to_try[-1], payload)
        used_model = models_to_try[-1]
    elif data is None:
        raise last_err

    cand = data.get("candidates", [{}])[0]
    parts = cand.get("content", {}).get("parts", [])
    text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
    meta = cand.get("groundingMetadata", {}) or {}
    queries = meta.get("webSearchQueries", []) or []
    chunks = [
        {
            "title": c.get("web", {}).get("title", ""),
            "uri": c.get("web", {}).get("uri", ""),
        }
        for c in (meta.get("groundingChunks", []) or [])
        if c.get("web", {}).get("uri")
    ]
    return text, used_model, search_used, queries, chunks


def call_openai_web_search(api_key: str, prompt: str) -> tuple:
    """Optional live Web Search pass via OpenAI Responses API when OPENAI_API_KEY has credits."""
    res = requests.post(
        "https://api.openai.com/v1/responses",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        json={"model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"), "tools": [{"type": "web_search"}], "input": prompt},
        timeout=60,
    )
    res.raise_for_status()
    data = res.json()
    text_parts = []
    citations = []
    for item in data.get("output", []) or []:
        if item.get("type") == "message":
            for c in item.get("content", []) or []:
                if c.get("text"):
                    text_parts.append(c["text"])
                for ann in c.get("annotations", []) or []:
                    if ann.get("url"):
                        citations.append({"title": ann.get("title", ""), "uri": ann["url"]})
    return "\n".join(text_parts).strip(), citations


def main() -> int:
    load_dotenv()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    summaries = [s for s in (extract_page_summary(rel) for rel in TARGET_PAGES) if s]
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    if not api_key:
        print("[GEMINI] GEMINI_API_KEY not configured in .env or environment; skipping live LLM audit.")
        return 0

    try:
        serp_prompt = (
            "Use Google Search to check live search results, MahaRERA/project disclosures, and top-ranking pages for:\n"
            + "\n".join(f"- {q}" for q in SERP_MONITOR_QUERIES)
            + "\n\nSummarize key live SERP competitors, verified facts/disclaimers, and top content gaps for "
              "krisalahiranandanitownships.com concisely in Markdown bullets (max 25 lines)."
        )
        serp_text, used_model, search_used, web_queries, sources = call_gemini_grounded(
            api_key, serp_prompt, use_search=True
        )

        openai_key = os.getenv("OPENAI_API_KEY", "").strip()
        if not search_used and openai_key:
            try:
                oa_text, oa_sources = call_openai_web_search(openai_key, serp_prompt)
                if oa_text:
                    serp_text = oa_text
                    sources = oa_sources
                    search_used = True
                    used_model = f"{used_model} + openai-web-search"
            except Exception as oa_exc:
                print(f"[OPENAI] Web Search skipped: {oa_exc}")

        audit_prompt = (
            "You are a Principal Technical SEO & Google Search Quality Rater.\n"
            "Audit the following JSON metadata summary of core entity pages for Krisala Hiranandani Township, "
            "Della Townships Pune, Eleva by Hiranandani Nagpur, and Pune Real Estate. "
            "Identify any SERP CTR, title/meta length, E-E-A-T, schema, or Helpful Content improvements "
            "concisely in Markdown bullet points (max 25 lines). Keep all recommendations strictly compliant "
            "with Google Helpful Content and anti-spam policies.\n\n"
            + json.dumps(summaries, indent=2, ensure_ascii=False)
        )
        audit_text, _, _, _, _ = call_gemini_grounded(api_key, audit_prompt, use_search=False)
    except Exception as exc:
        print(f"[GEMINI] Live audit skipped due to API error: {exc}")
        return 0

    sources_md = "\n".join(
        f"- [{s['title'] or s['uri']}]({s['uri']})" for s in sources[:12]
    ) or "- No grounding chunks returned."

    report = (
        f"# Gemini API Live Web Search & SEO Calibration Report\n\n"
        f"- **Generated**: {now}\n"
        f"- **Model**: `{used_model}`\n"
        f"- **Google Search Grounding**: `{'enabled' if search_used else 'fallback-off'}`\n"
        f"- **Web Search Queries Executed**: `{len(web_queries)}` ({', '.join(web_queries[:6])})\n"
        f"- **Pages Audited**: {len(summaries)}\n\n"
        f"## 1. Live Google Search Grounding Intelligence\n\n{serp_text}\n\n"
        f"### Grounded Web Sources\n{sources_md}\n\n"
        f"## 2. On-Page Metadata & E-E-A-T Calibration Audit\n\n{audit_text}\n"
    )
    REPORT_PATH.write_text(report, encoding="utf-8")
    print(
        f"[GEMINI] Saved grounded SEO report to {REPORT_PATH} "
        f"(model={used_model}, search_grounding={search_used}, queries={len(web_queries)}, sources={len(sources)})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
