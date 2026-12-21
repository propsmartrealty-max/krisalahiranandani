#!/usr/bin/env python3
"""Enterprise infrastructure regression & integrity audit."""

import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> int:
    errors = []

    # 1. HTML JSON-LD & frontend privacy check
    html_files = [
        p for p in sorted(ROOT.rglob("*.html"))
        if not any(part in p.parts for part in ("node_modules", ".git", "dist", "build"))
    ]
    bad_jsonld = 0
    exposed_brand = 0
    for p in html_files:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        low = txt.lower()
        if "propsmartrealty" in low or "propsmart realty" in low:
            exposed_brand += 1
            errors.append(f"Brand leak in {p.relative_to(ROOT)}")
        for m in re.finditer(
            r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
            txt,
            re.S | re.I,
        ):
            try:
                json.loads(m.group(1))
            except Exception as exc:
                bad_jsonld += 1
                errors.append(f"Invalid JSON-LD in {p.relative_to(ROOT)}: {exc}")

    # 2. XML sitemaps
    xml_files = sorted(ROOT.glob("*sitemap*.xml"))
    bad_xml = 0
    for xp in xml_files:
        try:
            ET.parse(xp)
        except Exception as exc:
            bad_xml += 1
            errors.append(f"Invalid XML in {xp.name}: {exc}")

    # 3. Core JSON & discovery manifests
    json_targets = [
        ".well-known/acp.json",
        ".well-known/agent-card.json",
        ".well-known/agent-skills/index.json",
        ".well-known/ai-plugin.json",
        ".well-known/api-catalog",
        ".well-known/http-message-signatures-directory",
        ".well-known/mcp/server-card.json",
        ".well-known/openapi.json",
        "ai-facts.json",
        "citations.jsonld",
        "manifest.json",
    ]
    bad_json = 0
    for jt in json_targets:
        jp = ROOT / jt
        if not jp.exists():
            bad_json += 1
            errors.append(f"Missing manifest: {jt}")
            continue
        try:
            json.loads(jp.read_text(encoding="utf-8"))
        except Exception as exc:
            bad_json += 1
            errors.append(f"Invalid JSON in {jt}: {exc}")

    # 3b. Verify Agent Skills SHA-256 digests
    skills_idx = json.loads((ROOT / ".well-known/agent-skills/index.json").read_text(encoding="utf-8"))
    import hashlib
    for sk in skills_idx.get("skills", []):
        sk_path = ROOT / ".well-known/agent-skills" / sk["name"] / "SKILL.md"
        if not sk_path.exists():
            bad_json += 1
            errors.append(f"Missing skill file: {sk_path}")
        else:
            actual = "sha256:" + hashlib.sha256(sk_path.read_bytes()).hexdigest()
            if actual != sk.get("digest"):
                bad_json += 1
                errors.append(f"Digest mismatch for {sk['name']}: {actual} != {sk.get('digest')}")

    # 4. Required edge & AI files
    required_files = [
        "_headers",
        "_redirects",
        "robots.txt",
        "sw.js",
        "llms.txt",
        "llms-full.txt",
        "functions/_middleware.js",
        "functions/mcp.js",
    ]
    missing_req = 0
    for rf in required_files:
        if not (ROOT / rf).exists():
            missing_req += 1
            errors.append(f"Missing required infra file: {rf}")

    print(
        f"HTML={len(html_files)} | XML={len(xml_files)} | JSON_MANIFESTS={len(json_targets)} | "
        f"bad_jsonld={bad_jsonld} | bad_xml={bad_xml} | bad_json={bad_json} | "
        f"missing_req={missing_req} | exposed_brand={exposed_brand}"
    )
    if errors:
        for e in errors[:20]:
            print("  [ERR]", e)
        return 1
    print("ENTERPRISE_INFRA_AUDIT: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
