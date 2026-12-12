#!/usr/bin/env python3
"""Render docs/SOURCES.md dari index.json (dikelompokkan per sayap/bahasa)."""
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

WINGS = ("COMIC", "NOVEL", "ANIME")
WING_NAME = {"COMIC": "Komik", "NOVEL": "Novel", "ANIME": "Anime"}
WING_SLUG = {"COMIC": "comic", "NOVEL": "novel", "ANIME": "anime"}


def main() -> None:
    plugins = json.loads(INDEX.read_text(encoding="utf-8"))["plugins"]
    jumlah = {w: sum(1 for p in plugins if p.get("type") == w) for w in WINGS}
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for plugin in plugins:
        groups[(plugin.get("type", "COMIC"), plugin.get("lang", "multi"))].append(plugin)

    lines = [
        "# Daftar Sumber",
        "",
        f"Total **{len(plugins)} plugin** — "
        + ", ".join(f"{jumlah[w]} {WING_NAME[w].lower()}" for w in WINGS)
        + ".",
        "Semua dibaca langsung (streaming). Unduhan opsional per chapter.",
        "",
        "Index per sayap: "
        + ", ".join(
            f"[{WING_NAME[w]}](../index/{WING_SLUG[w]}.json)" for w in WINGS
        )
        + ".",
        "",
    ]
    for kind in WINGS:
        if jumlah[kind] == 0:
            lines += [
                f"## {WING_NAME[kind]} (0)",
                "",
                "Sayap ini sudah disiapkan tetapi belum berisi plugin. "
                "Kontrak stream belum dibekukan; lihat `docs/FORMAT.md`.",
                "",
            ]
            continue
        for (group_kind, lang) in sorted(
            (k for k in groups if k[0] == kind), key=lambda k: k[1]
        ):
            items = sorted(groups[(group_kind, lang)], key=lambda p: p["name"].lower())
            lines += [
                f"## {WING_NAME[kind]} · {LANG_NAMES.get(lang, lang)} ({len(items)})",
                "",
                "| Nama | Sumber | Mesin |",
                "|------|--------|-------|",
            ]
            for item in items:
                host = (
                    item["baseUrl"]
                    .replace("https://", "")
                    .replace("http://", "")
                    .rstrip("/")
                )
                engine = item.get("engine") or "khusus"
                lines.append(f"| {item['name']} | `{host}` | `{engine}` |")
            lines.append("")

    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Ditulis: {OUT} ({len(plugins)} plugin)")


if __name__ == "__main__":
    main()
