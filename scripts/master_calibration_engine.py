#!/usr/bin/env python3
"""
Master Calibration & Peak-Performance Orchestrator
Integrates:
  1. Canonical Sitemaps & Index Generation
  2. Enterprise Infrastructure, JSON-LD, XML, and Agent-Skills Digest Audit
  3. Gemini API (gemini-3.5-flash-lite) SEO Calibration Report
  4. Cloudflare Edge Cache Purge
  5. Google WebSub + IndexNow + AI Manifest Broadcast
  6. Google Indexing API Batch Dispatch (when GCP quota available)
"""

import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def run_step(label: str, args: list, allow_fail: bool = False) -> int:
    print(f"\n{'=' * 72}\n  {label}\n{'=' * 72}")
    res = subprocess.run([sys.executable, *args], cwd=ROOT)
    status = "PASS" if res.returncode == 0 else f"WARN(exit={res.returncode})"
    print(f"  -> {label}: {status}")
    if res.returncode != 0 and not allow_fail:
        sys.exit(res.returncode)
    return res.returncode


def main() -> int:
    print(f"Master Calibration Started: {datetime.now(timezone.utc).isoformat()}")
    run_step("1. Canonical Sitemap & Index Sync", ["scripts/generate_programmatic_sitemaps.py"])
    run_step("2. Enterprise Infra, Schema & Manifest Audit", ["scripts/enterprise_infra_audit.py"])
    run_step("3. Gemini API SEO Calibration", ["scripts/gemini_seo_auditor.py"], allow_fail=True)
    run_step(
        "4. Cloudflare Edge Purge + WebSub + IndexNow Broadcast",
        ["scripts/enterprise_google_indexing_suite.py", "--mode", "broadcast"],
        allow_fail=True,
    )
    run_step(
        "5. Enterprise Google & AI Search Fetcher",
        ["scripts/enterprise_google_fetcher.py"],
        allow_fail=True,
    )
    run_step("6. Google Indexing API Status", ["scripts/google_indexing.py", "--status"], allow_fail=True)
    print(f"\nMaster Calibration Completed: {datetime.now(timezone.utc).isoformat()}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
