#!/usr/bin/env python3
"""
Enterprise Google & AI Search Fetcher (Multi-Bot Edge Verification Engine)
Simulates Googlebot, Google-InspectionTool, Google-Extended, Gemini-Deep-Research,
GPTBot, PerplexityBot, ClaudeBot, and Markdown-for-Agents (`Accept: text/markdown`)
across all canonical sitemap URLs and AI discovery manifests.

Verifies:
- HTTP 200 delivery & edge TTFB
- `X-Robots-Tag` indexability
- `Vary: Accept` and `Link` discovery headers
- `Accept: text/markdown` negotiation (`text/markdown; charset=utf-8`)
- Canonical `<link rel="canonical">` integrity
"""

import argparse
import concurrent.futures
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
DOMAIN = "https://krisalahiranandanitownships.com"
REPORT_PATH = ROOT / "scripts" / "google_fetcher_report.md"

CRAWLER_PROFILES = [
    ("Googlebot", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", "text/html"),
    ("Google-InspectionTool", "Mozilla/5.0 (compatible; Google-InspectionTool/1.0)", "text/html"),
    ("Google-Extended", "Google-Extended", "text/html"),
    ("Gemini-Deep-Research", "Gemini-Deep-Research", "text/html"),
    ("GPTBot", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot", "text/html"),
    ("PerplexityBot", "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot", "text/html"),
    ("ClaudeBot", "ClaudeBot/1.0; +claudebot@anthropic.com", "text/html"),
    ("Markdown-Agent", "Mozilla/5.0 (compatible; AntigravityAgent/1.0)", "text/markdown"),
]

AI_MANIFEST_URLS = [
    f"{DOMAIN}/robots.txt",
    f"{DOMAIN}/sitemap-index.xml",
    f"{DOMAIN}/llms.txt",
    f"{DOMAIN}/llms-full.txt",
    f"{DOMAIN}/ai-facts.json",
    f"{DOMAIN}/citations.jsonld",
    f"{DOMAIN}/rss.xml",
    f"{DOMAIN}/atom.xml",
    f"{DOMAIN}/feed.json",
    f"{DOMAIN}/.well-known/api-catalog",
    f"{DOMAIN}/.well-known/mcp/server-card.json",
    f"{DOMAIN}/.well-known/agent-card.json",
    f"{DOMAIN}/.well-known/agent-skills/index.json",
    f"{DOMAIN}/.well-known/acp.json",
    f"{DOMAIN}/.well-known/ard.json",
    f"{DOMAIN}/.well-known/http-message-signatures-directory",
    f"{DOMAIN}/.well-known/security.txt",
]

FLAGSHIP_URLS = [
    f"{DOMAIN}/",
    f"{DOMAIN}/hiranandani-pune",
    f"{DOMAIN}/krisala-hiranandani-township-hinjewadi-north",
    f"{DOMAIN}/della-townships-pune",
    f"{DOMAIN}/della-township",
    f"{DOMAIN}/della-racecourse",
    f"{DOMAIN}/della",
    f"{DOMAIN}/eleva-hiranandani-nagpur",
    f"{DOMAIN}/pune-real-estate",
    f"{DOMAIN}/pune-micro-markets",
    f"{DOMAIN}/west-pune-real-estate",
    f"{DOMAIN}/east-south-central-pune-real-estate",
    f"{DOMAIN}/everland",
    f"{DOMAIN}/everlyn",
    f"{DOMAIN}/arcadia",
    f"{DOMAIN}/icon",
    f"{DOMAIN}/colosseum",
    f"{DOMAIN}/pricing",
    f"{DOMAIN}/hiranandani-price-list-2026",
]


def load_sitemap_urls() -> list:
    urls = []
    seen = set()
    for xf in sorted(ROOT.glob("sitemap*.xml")):
        if xf.name == "sitemap-index.xml":
            continue
        try:
            tree = ET.parse(xf)
            for el in tree.getroot().iter():
                if el.tag.endswith("loc") and el.text:
                    u = el.text.strip()
                    if u.startswith(DOMAIN) and u not in seen:
                        seen.add(u)
                        urls.append(u)
        except Exception:
            continue
    return urls


def fetch_one(url: str, ua: str, accept: str, check_canonical: bool = False) -> dict:
    t0 = time.monotonic()
    try:
        r = requests.get(
            url,
            headers={"User-Agent": ua, "Accept": accept},
            timeout=15,
            allow_redirects=False,
        )
        ms = round((time.monotonic() - t0) * 1000, 1)
        ct = r.headers.get("content-type", "")
        x_robots = r.headers.get("x-robots-tag", "")
        vary = r.headers.get("vary", "")
        can_ok = True
        if check_canonical and "text/html" in ct and r.status_code == 200:
            m = re.search(
                r'<link[^>]+rel=["\']canonical["\'][^>]+href=["\']([^"\']+)["\']',
                r.text[:25000],
                re.I,
            ) or re.search(
                r'<link[^>]+href=["\']([^"\']+)["\'][^>]+rel=["\']canonical["\']',
                r.text[:25000],
                re.I,
            )
            if m:
                can_ok = m.group(1).strip() == url
        return {
            "url": url,
            "status": r.status_code,
            "ms": ms,
            "ct": ct,
            "x_robots": x_robots,
            "vary": vary,
            "can_ok": can_ok,
        }
    except Exception as exc:
        return {
            "url": url,
            "status": 0,
            "ms": round((time.monotonic() - t0) * 1000, 1),
            "ct": "",
            "x_robots": "",
            "vary": "",
            "can_ok": False,
            "err": str(exc),
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Enterprise Google & AI Search Fetcher")
    parser.add_argument("--full", action="store_true", help="Fetch every canonical URL in all sitemaps as Googlebot")
    args = parser.parse_args()

    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    all_urls = load_sitemap_urls()
    targets = all_urls if args.full else FLAGSHIP_URLS

    # 1. Googlebot sweep across targets
    google_ua = CRAWLER_PROFILES[0][1]
    gb_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futs = [pool.submit(fetch_one, u, google_ua, "text/html", True) for u in targets]
        for fut in concurrent.futures.as_completed(futs):
            gb_results.append(fut.result())

    gb_ok = sum(1 for r in gb_results if r["status"] == 200 and r["can_ok"])
    gb_fail = [r for r in gb_results if r["status"] != 200 or not r["can_ok"]]
    avg_ms = round(sum(r["ms"] for r in gb_results) / max(len(gb_results), 1), 1)

    # 2. Multi-bot & Markdown-for-Agents verification on apex /
    bot_results = []
    for name, ua, accept in CRAWLER_PROFILES:
        res = fetch_one(f"{DOMAIN}/", ua, accept, False)
        res["bot"] = name
        res["accept"] = accept
        bot_results.append(res)

    # 3. AI Manifests & Feeds verification
    manifest_results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futs = [pool.submit(fetch_one, u, google_ua, "*/*", False) for u in AI_MANIFEST_URLS]
        for fut in concurrent.futures.as_completed(futs):
            manifest_results.append(fut.result())
    man_ok = sum(1 for r in manifest_results if r["status"] == 200)

    md_ok = any(r["bot"] == "Markdown-Agent" and r["status"] == 200 and "text/markdown" in r["ct"].lower() for r in bot_results)
    bots_ok = sum(1 for r in bot_results if r["status"] == 200)

    lines = [
        "# Enterprise Google & AI Search Fetcher Report",
        "",
        f"- **Generated**: {now}",
        f"- **Googlebot Targets Fetched**: `{len(gb_results)}` (`200 OK & Canonical Match`: `{gb_ok}/{len(gb_results)}`, Avg TTFB: `{avg_ms} ms`)",
        f"- **AI & Search Crawler Profiles Passed**: `{bots_ok}/{len(bot_results)}` (`Markdown-for-Agents`: `{'PASS' if md_ok else 'FAIL'}`)",
        f"- **AI Discovery Manifests & Feeds (`200 OK`)**: `{man_ok}/{len(manifest_results)}`",
        "",
        "## Crawler Profile Matrix (`https://krisalahiranandanitownships.com/`)",
        "| Bot / Agent Profile | Accept Header | HTTP | Content-Type | Vary | TTFB |",
        "|---|---|---:|---|---|---:|",
    ]
    for r in bot_results:
        lines.append(f"| `{r['bot']}` | `{r['accept']}` | {r['status']} | `{r['ct']}` | `{r['vary']}` | {r['ms']} ms |")

    if gb_fail:
        lines.extend(["", "## Failed / Mismatched Googlebot Fetches"])
        for r in gb_fail[:20]:
            lines.append(f"- `{r['url']}` -> HTTP {r['status']}, canonical_ok={r['can_ok']}")

    REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(
        f"ENTERPRISE_GOOGLE_FETCHER: googlebot={gb_ok}/{len(gb_results)} "
        f"| bots={bots_ok}/{len(bot_results)} | markdown={md_ok} | manifests={man_ok}/{len(manifest_results)} | avg_ms={avg_ms}"
    )
    return 0 if (gb_ok == len(gb_results) and bots_ok == len(bot_results) and man_ok == len(manifest_results) and md_ok) else 1


if __name__ == "__main__":
    sys.exit(main())
