#!/usr/bin/env python3
"""
Gemini API SEO & Content Calibration Engine
Uses Google Gemini API (gemini-2.5-flash) to audit key landing pages for
E-E-A-T, Google Helpful Content compliance, entity clarity, and SERP CTR.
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
GEMINI_ENDPOINT = (
    f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
)

TARGET_PAGES = [
    "index.html",
    "krisala-hiranandani-township-hinjewadi-north.html",
    "della-townships-pune.html",
    "everland.html",
    "colosseum.html",
    "arcadia.html",
    "krisala-hiranandani-2-bhk-hinjewadi.html",
    "krisala-hiranandani-3-bhk-hinjewadi.html",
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


def call_gemini(api_key: str, summaries: list) -> str:
    prompt = (
        "You are a Principal Technical SEO & Google Search Quality Rater.\n"
        "Audit the following JSON metadata summary of core pages for Krisala Hiranandani Township "
        "(Hinjewadi North, Pune). Identify any SERP CTR, title/meta length, E-E-A-T, schema, or "
        "keyword-focus improvements concisely in Markdown bullet points (max 25 lines). "
        "Ensure all recommendations remain strictly compliant with Google Helpful Content and spam policies.\n\n"
        + json.dumps(summaries, indent=2, ensure_ascii=False)
    )
    res = requests.post(
        GEMINI_ENDPOINT,
        params={"key": api_key},
        json={"contents": [{"parts": [{"text": prompt}]}]},
        timeout=45,
    )
    res.raise_for_status()
    data = res.json()
    return (
        data.get("candidates", [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "")
        .strip()
    )


def main() -> int:
    load_dotenv()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    summaries = [s for s in (extract_page_summary(rel) for rel in TARGET_PAGES) if s]
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    if not api_key:
        print("[GEMINI] GEMINI_API_KEY not configured in .env or environment; skipping live LLM audit.")
        return 0

    try:
        analysis = call_gemini(api_key, summaries)
    except Exception as exc:
        print(f"[GEMINI] Live audit skipped due to API error: {exc}")
        return 0

    report = (
        f"# Gemini API SEO Calibration Report\n\n"
        f"- **Generated**: {now}\n"
        f"- **Model**: `{GEMINI_MODEL}`\n"
        f"- **Pages Audited**: {len(summaries)}\n\n"
        f"{analysis}\n"
    )
    REPORT_PATH.write_text(report, encoding="utf-8")
    print(f"[GEMINI] Saved SEO calibration report to {REPORT_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
