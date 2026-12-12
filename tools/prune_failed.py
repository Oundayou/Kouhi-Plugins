#!/usr/bin/env python3
"""Buang plugin generated yang gagal verifikasi, tandai yang lolos.

Format results.tsv (dari verifier):
    host<TAB>PASS<TAB>...
    host<TAB>FAIL<TAB>...

Contoh:
    python3 tools/prune_failed.py --results /tmp/results.tsv
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
PLUGINS = ROOT / "plugins"


def host_of(url: str) -> str:
    return url.replace("https://", "").replace("http://", "").split("/")[0].lower().removeprefix("www.")


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value or "site"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--results", required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    verdict = {}
    for line in Path(args.results).read_text(encoding="utf-8").splitlines():
        parts = line.split("\t")
        if len(parts) >= 2:
            verdict[parts[0]] = parts[1]

    index = json.loads(INDEX.read_text(encoding="utf-8"))
    kept, dropped = [], []
    for plugin in index.get("plugins", []):
        if not plugin.get("generated"):
            kept.append(plugin)
            continue
        result = verdict.get(host_of(plugin.get("baseUrl", "")))
        if result == "PASS":
            plugin["verified"] = True
            kept.append(plugin)
        else:
            dropped.append(plugin)
            script = plugin.get("scriptUrl", "")
            if not args.dry_run and script:
                shutil.rmtree(ROOT / Path(script).parent, ignore_errors=True)

    index["plugins"] = kept
    if not args.dry_run:
        INDEX.write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"Lolos: {len(kept) - sum(1 for p in kept if not p.get('generated'))} generated")
    print(f"Dibuang: {len(dropped)}")
    for plugin in dropped:
        print("  -", plugin["name"], plugin.get("baseUrl"))
    print(f"Total index: {len(kept)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
