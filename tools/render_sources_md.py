#!/usr/bin/env python3
"""Render docs/SOURCES.md dari index.json (dikelompokkan per tipe/bahasa)."""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
OUT = ROOT / "docs" / "SOURCES.md"

LANG_NAMES = {
    "id": "Indonesia",
    "en": "English",
    "ja": "Jepang",
    "ko": "Korea",
    "zh": "Mandarin",
    "es": "Spanyol",
    "fr": "Prancis",
    "pt": "Portugis",
    "pt-br": "Portugis (Brasil)",
    "ru": "Rusia",
    "vi": "Vietnam",
    "th": "Thailand",
    "tr": "Turki",
    "ar": "Arab",
    "multi": "Multi-bahasa",
}


def main() -> None:
    plugins = json.loads(INDEX.read_text(encoding="utf-8"))["plugins"]
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for plugin in plugins:
        groups[(plugin.get("type", "COMIC"), plugin.get("lang", "multi"))].append(plugin)

    lines = [
        "# Daftar Sumber",
        "",
        f"Total **{len(plugins)} plugin** di [`index.json`](../index.json).",
        "Semua dibaca langsung (streaming). Unduhan opsional per chapter.",
        "",
    ]
    order = {"COMIC": 0, "NOVEL": 1}
    for (kind, lang) in sorted(groups, key=lambda k: (order.get(k[0], 9), k[1])):
        items = sorted(groups[(kind, lang)], key=lambda p: p["name"].lower())
        title = "Komik" if kind == "COMIC" else "Novel"
        lines += [
            f"## {title} · {LANG_NAMES.get(lang, lang)} ({len(items)})",
            "",
            "| Nama | Sumber | Mesin |",
            "|------|--------|-------|",
        ]
        for item in items:
            host = item["baseUrl"].replace("https://", "").replace("http://", "").rstrip("/")
            engine = item.get("engine") or "khusus"
            lines.append(f"| {item['name']} | `{host}` | `{engine}` |")
        lines.append("")

    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Ditulis: {OUT} ({len(plugins)} plugin)")


if __name__ == "__main__":
    main()
