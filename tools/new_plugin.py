#!/usr/bin/env python3
"""Tambah plugin tulisan tangan ke sayap yang benar.

Membuat folder, menyalin template sayap, menghitung sha256, lalu
memperbarui index.json dan index/<sayap>.json. Tidak menyentuh sayap lain.

Contoh:
    python3 tools/new_plugin.py --wing comic --name "Nama Situs" \
        --url https://situs.example --lang id

    python3 tools/new_plugin.py --wing novel --name "Nama Situs" \
        --url https://situs.example --lang id --nsfw

Situs dengan tema Madara/WordPress/MangaThemesia lebih baik lewat
tools/generate_plugins.py; scaffolder ini untuk plugin yang ditulis tangan.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
PLUGINS = ROOT / "plugins"
WINGS = ("comic", "novel", "anime")
TYPE = {"comic": "COMIC", "novel": "NOVEL", "anime": "ANIME"}
TEMPLATE = {
    "comic": ROOT / "TEMPLATE_plugin.js",
    "novel": ROOT / "TEMPLATE_plugin.js",
    "anime": ROOT / "tools" / "template_anime.js",
}


def slugify(host: str) -> str:
    value = re.sub(r"[^a-z0-9]+", "-", host.lower()).strip("-")
    return value or "site"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write_json(path: Path, data) -> None:
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def refresh_indexes(index: dict) -> dict[str, int]:
    plugins = index.setdefault("plugins", [])
    urutan = {"COMIC": 0, "NOVEL": 1, "ANIME": 2}
    plugins.sort(
        key=lambda p: (
            urutan.get(p.get("type", ""), 9),
            p.get("lang", ""),
            p.get("name", "").lower(),
        )
    )
    counts: dict[str, int] = {}
    wing_dir = ROOT / "index"
    wing_dir.mkdir(exist_ok=True)
    for wing in WINGS:
        sub = [p for p in plugins if p.get("type", "").lower() == wing]
        counts[wing] = len(sub)
        write_json(
            wing_dir / f"{wing}.json",
            {"name": f"Kouhi {wing}", "wing": wing, "count": len(sub), "plugins": sub},
        )
    index["wings"] = {
        wing: {"index": f"index/{wing}.json", "count": counts[wing]} for wing in WINGS
    }
    write_json(INDEX, index)
    return counts


def main() -> int:
    parser = argparse.ArgumentParser(description="Tambah plugin tulisan tangan.")
    parser.add_argument("--wing", required=True, choices=WINGS)
    parser.add_argument("--name", required=True)
    parser.add_argument("--url", required=True)
    parser.add_argument("--lang", default="id")
    parser.add_argument("--nsfw", action="store_true")
    parser.add_argument(
        "--dry-run", action="store_true", help="tampilkan rencana tanpa menulis"
    )
    args = parser.parse_args()

    raw = args.url.strip()
    if not raw.startswith(("http://", "https://")):
        raw = "https://" + raw
    parsed = urlparse(raw)
    if not parsed.hostname or "." not in parsed.hostname:
        print(f"URL tidak masuk akal: {args.url}", file=sys.stderr)
        return 2
    host = parsed.hostname.lower().removeprefix("www.")
    base_url = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
    slug = slugify(host)
    plugin_id = f"{args.lang}.kouhi.{slug}"
    wing = args.wing

    index = json.loads(INDEX.read_text(encoding="utf-8"))
    plugins = index.setdefault("plugins", [])

    for p in plugins:
        if p.get("id") == plugin_id:
            print(f"id sudah ada: {plugin_id}", file=sys.stderr)
            return 1
        if p.get("baseUrl", "").rstrip("/").lower() == base_url.lower():
            print(
                f"baseUrl sudah ada: {p.get('name')} ({p.get('scriptUrl')})",
                file=sys.stderr,
            )
            return 1

    folder = PLUGINS / wing / slug
    script = folder / "plugin.js"
    if folder.exists():
        print(f"folder sudah ada: {folder.relative_to(ROOT)}", file=sys.stderr)
        return 1

    template = TEMPLATE[wing]
    if not template.is_file():
        print(f"template tidak ada: {template}", file=sys.stderr)
        return 2

    print(f"+ {wing}: {args.name} -> {base_url}")
    print(f"  berkas : plugins/{wing}/{slug}/plugin.js")
    print(f"  id     : {plugin_id}")

    if args.dry_run:
        print("(dry-run: tidak ada berkas yang ditulis)")
        return 0

    folder.mkdir(parents=True)
    body = template.read_text(encoding="utf-8").replace(
        "https://example.com", base_url, 1
    )
    script.write_text(body, encoding="utf-8")

    entry = {
        "id": plugin_id,
        "name": args.name.strip()[:80],
        "version": "1.0.0",
        "apiVersion": 1,
        "type": TYPE[wing],
        "lang": args.lang,
        "baseUrl": base_url,
        "scriptUrl": f"plugins/{wing}/{slug}/plugin.js",
        "sha256": sha256(script),
        "iconUrl": base_url + "/favicon.ico",
        "description": (
            f"Baca {wing} dari {host} langsung di Kouhi Reader. "
            "Streaming tanpa unduhan; unduh hanya jika kamu mau."
        ),
        "engine": "khusus",
        "format": "legacy",
        "nsfw": bool(args.nsfw),
        "generated": False,
    }
    plugins.append(entry)
    counts = refresh_indexes(index)

    print(f"  index  : index/{wing}.json ({counts[wing]} plugin)")
    print("Langkah berikutnya:")
    print(f"  1. edit plugins/{wing}/{slug}/plugin.js")
    print("  2. python3 tools/validate.py")
    print("  3. uji populer -> chapter -> isi di Kouhi Reader")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
