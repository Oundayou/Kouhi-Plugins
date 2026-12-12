#!/usr/bin/env python3
"""Generate plugin files + index.json for Kouhi-Plugins.

Sumber diambil dari tools/catalog.json (hasil probing domain + deteksi engine).
Plugin lama di plugins/ dan entri lama di index.json tidak disentuh.

Generator hanya menulis sayap COMIC dan NOVEL. Situs ANIME butuh pembaca
stream, jadi harus ditulis tangan lewat tools/new_plugin.py.

Jalankan:
    python3 tools/generate_plugins.py --tambah    # tambah kandidat baru dari katalog
    python3 tools/generate_plugins.py --tambah --dry-run
    python3 tools/generate_plugins.py --rebuild   # tulis ulang plugin generated

Tanpa --tambah atau --rebuild, tidak ada berkas yang ditulis. Ini sengaja:
katalog berisi kandidat yang belum tentu hidup, jadi penambahan massal harus
diminta secara eksplisit.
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
    tambah = "--tambah" in sys.argv

    if not rebuild and not tambah:
        print(
            "Tidak ada yang ditulis. Pilih:\n"
            "  --tambah   tambah kandidat baru dari tools/catalog.json\n"
            "  --rebuild  tulis ulang plugin generated yang sudah ada\n"
            "Tambahkan --dry-run untuk melihat rencana."
        )
        return 0

    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    existing = index.setdefault("plugins", [])
    awal = len(existing)
    generated_hosts = {
        host_of(p.get("baseUrl", "")): p
        for p in existing
        if p.get("generated")
    }
    used_hosts = {host_of(p.get("baseUrl", "")) for p in existing}
    used_ids = {p["id"] for p in existing}

    added = []
    updated = 0
    skipped_anime = []
    for site in catalog:
        host = host_of(site["baseUrl"])
        previous = generated_hosts.get(host) if rebuild else None
        # --rebuild hanya menulis ulang plugin generated yang sudah ada.
        # Tanpa ini, rebuild akan menambah semua kandidat katalog yang belum
        # pernah diverifikasi.
        if rebuild and previous is None:
            continue
        if not rebuild and host in used_hosts:
            continue
        if any(word in site["name"].lower() for word in BANNED_WORDS):
            continue
        if site["type"].upper() not in ("COMIC", "NOVEL"):
            skipped_anime.append(site["name"])
            continue

        site_id = f"{site['lang']}.kouhi.{slugify(host)}"
        if site_id in used_ids and not previous:
            continue

        wing = site["type"].lower()
        folder = PLUGINS / wing / slugify(host)
        script = folder / "plugin.js"
        relative = f"plugins/{wing}/{slugify(host)}/plugin.js"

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
            "format": "legacy",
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
        # Urutkan: komik, novel, anime; lalu bahasa; lalu nama.
        urutan = {"COMIC": 0, "NOVEL": 1, "ANIME": 2}
        existing.sort(
            key=lambda p: (
                urutan.get(p.get("type", ""), 9),
                p.get("lang", ""),
                p.get("name", "").lower(),
            )
        )
        counts = {}
        for wing in ("comic", "novel", "anime"):
            sub = [p for p in existing if p.get("type", "").lower() == wing]
            counts[wing] = len(sub)
            wing_dir = ROOT / "index"
            wing_dir.mkdir(exist_ok=True)
            (wing_dir / f"{wing}.json").write_text(
                json.dumps(
                    {"name": f"Kouhi {wing}", "wing": wing, "count": len(sub), "plugins": sub},
                    ensure_ascii=False,
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
        index["wings"] = {
            wing: {"index": f"index/{wing}.json", "count": counts[wing]}
            for wing in ("comic", "novel", "anime")
        }
        INDEX.write_text(
            json.dumps(index, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    print(f"Ditambahkan: {len(added)} plugin | Diperbarui: {updated} plugin")
    for entry in added:
        print(f"  {entry['type']:5} {entry['lang']:5} {entry['name']}")
    if skipped_anime:
        print(
            f"Dilewati: {len(skipped_anime)} situs ANIME "
            "(butuh plugin stream tulisan tangan)"
        )
        for nama in skipped_anime[:5]:
            print(f"  ANIME {nama}")
        if len(skipped_anime) > 5:
            print(f"  … dan {len(skipped_anime) - 5} lagi")
    print(f"Total di index: {len(existing) if not dry_run else awal + len(added)}")
    if dry_run:
        print("(dry-run: tidak ada berkas yang ditulis)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
