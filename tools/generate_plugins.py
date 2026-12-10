#!/usr/bin/env python3
"""Generate plugin files + index.json for Kouhi-Plugins.

Sumber diambil dari tools/catalog.json (hasil probing domain + deteksi engine).
Plugin lama di plugins/ dan entri lama di index.json tidak disentuh.

Jalankan:
    python3 tools/generate_plugins.py           # tambah plugin baru
    python3 tools/generate_plugins.py --dry-run # lihat rencana saja
    python3 tools/generate_plugins.py --rebuild # tulis ulang semua plugin generated
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = (ROOT / "tools" / "universal_plugin.js.tmpl").read_text(encoding="utf-8")
CATALOG = ROOT / "tools" / "catalog.json"
INDEX = ROOT / "index.json"
PLUGINS = ROOT / "plugins"

BANNED_WORDS = (
    "hentai", "doujin", "porn", "xxx", "rule34", "nhentai", "e-hentai",
    "mangasusu", "komik dewasa", "dewasa", "18+", "adult", "lewd",
)


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"^https?://", "", value)
    value = re.sub(r"^www\.", "", value)
    value = re.sub(r"[^a-z0-9]+", "-", value).strip("-")
    return value or "site"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def host_of(url: str) -> str:
    return re.sub(r"^https?://", "", url).split("/")[0].lower().replace("www.", "")


def render(site: dict) -> str:
    return (
        TEMPLATE.replace("__BASE__", site["baseUrl"])
        .replace("__NAME__", site["name"].replace('"', ""))
        .replace("__TYPE__", site["type"])
        .replace("__ENGINE__", site["engine"])
    )


def main() -> int:
    dry_run = "--dry-run" in sys.argv
    rebuild = "--rebuild" in sys.argv

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    existing = index.setdefault("plugins", [])
    catalog_hosts = {host_of(s["baseUrl"]) for s in catalog}
    generated_hosts = {
        host_of(p.get("baseUrl", "")): p
        for p in existing
        if p.get("generated") or host_of(p.get("baseUrl", "")) in catalog_hosts
    }
    used_hosts = {host_of(p.get("baseUrl", "")) for p in existing}
    used_ids = {p["id"] for p in existing}

    added = []
    updated = 0
    for site in catalog:
        host = host_of(site["baseUrl"])
        previous = generated_hosts.get(host) if rebuild else None
        if host in used_hosts and not previous:
            continue
        if any(word in site["name"].lower() for word in BANNED_WORDS):
            continue

        site_id = f"{site['lang']}.kouhi.{slugify(host)}"
        if site_id in used_ids and not previous:
            continue

        folder = PLUGINS / slugify(host)
        script = folder / "plugin.js"
        relative = f"plugins/{slugify(host)}/plugin.js"

        if not dry_run:
            folder.mkdir(parents=True, exist_ok=True)
            script.write_text(render(site), encoding="utf-8")

        fields = {
            "id": site_id,
            "name": site["name"][:80],
            "version": "1.0.0",
            "apiVersion": 1,
            "type": site["type"],
            "lang": site["lang"],
            "baseUrl": site["baseUrl"],
            "scriptUrl": relative,
            "sha256": "" if dry_run else sha256(script),
            "iconUrl": site["baseUrl"].rstrip("/") + "/favicon.ico",
            "description": (
                f"Baca {site['type'].lower()} dari {host} langsung di Kouhi Reader. "
                "Streaming tanpa unduhan; unduh hanya jika kamu mau."
            ),
            "engine": site["engine"],
            "nsfw": False,
            "generated": True,
        }
        if previous is not None:
            previous.update(fields)
            updated += 1
            continue

        existing.append(fields)
        used_hosts.add(host)
        used_ids.add(site_id)
        generated_hosts[host] = fields
        added.append(fields)

    if not dry_run:
        # Urutkan: komik dulu per bahasa, lalu novel per bahasa, lalu nama.
        existing.sort(key=lambda p: (p.get("type", ""), p.get("lang", ""), p.get("name", "").lower()))
        INDEX.write_text(
            json.dumps(index, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print(f"Ditambahkan: {len(added)} plugin | Diperbarui: {updated} plugin")
    for entry in added:
        print(f"  {entry['type']:5} {entry['lang']:5} {entry['name']}")
    print(f"Total di index: {len(existing)}")
    if dry_run:
        print("(dry-run: tidak ada berkas yang ditulis)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
