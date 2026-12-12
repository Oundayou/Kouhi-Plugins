#!/usr/bin/env python3
"""Validasi statis repo Kouhi-Plugins.

Cek yang tidak butuh jaringan:
  - field wajib di setiap entri index;
  - tipe cocok dengan sayap di path (plugins/<sayap>/<slug>/plugin.js);
  - berkas ada dan sha256 cocok;
  - id tidak dobel;
  - tidak ada berkas .js yatim di dalam sayap;
  - index per sayap sinkron dengan index.json.

Jalankan:
    python3 tools/validate.py
    python3 tools/validate.py --wing comic
    python3 tools/validate.py --quiet
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
WINGS = ("comic", "novel", "anime")
TYPE_WING = {"COMIC": "comic", "NOVEL": "novel", "ANIME": "anime"}
REQUIRED = (
    "id", "name", "version", "apiVersion", "type", "lang",
    "baseUrl", "scriptUrl", "sha256", "format",
)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--wing", choices=WINGS, help="batasi pemeriksaan ke satu sayap")
    parser.add_argument("--quiet", action="store_true")
    args = parser.parse_args()

    errors: list[str] = []
    warnings: list[str] = []

    try:
        root = json.loads(INDEX.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        print(f"index.json tidak terbaca: {exc}")
        return 1

    plugins = root.get("plugins", [])
    if not isinstance(plugins, list):
        print("index.json: 'plugins' bukan array")
        return 1

    dipilih = [p for p in plugins if args.wing is None or TYPE_WING.get(p.get("type")) == args.wing]

    ids = Counter()
    for i, p in enumerate(dipilih):
        label = p.get("id") or f"entri#{i}"
        for key in REQUIRED:
            if key not in p or p[key] in (None, ""):
                errors.append(f"{label}: field wajib '{key}' kosong")
        tipe = p.get("type")
        wing = TYPE_WING.get(tipe)
        if not wing:
            errors.append(f"{label}: type '{tipe}' tidak dikenal")
            continue

        script = p.get("scriptUrl", "")
        bagian = Path(script).parts
        if len(bagian) != 4 or bagian[0] != "plugins" or bagian[1] != wing or bagian[3] != "plugin.js":
            errors.append(
                f"{label}: scriptUrl '{script}' harus plugins/{wing}/<slug>/plugin.js"
            )
        if p.get("format") != "legacy":
            errors.append(f"{label}: format harus 'legacy', bukan {p.get('format')!r}")

        berkas = ROOT / script
        if not berkas.is_file():
            errors.append(f"{label}: berkas tidak ada: {script}")
        elif p.get("sha256") and sha256(berkas) != p["sha256"]:
            errors.append(f"{label}: sha256 tidak cocok dengan {script}")

        if not (p.get("baseUrl") or "").startswith(("http://", "https://")):
            errors.append(f"{label}: baseUrl tidak http(s): {p.get('baseUrl')}")

        ids[p.get("id")] += 1

    for plugin_id, jumlah in ids.items():
        if jumlah > 1:
            errors.append(f"id dobel {jumlah}x: {plugin_id}")

    # Berkas .js yang tidak tercatat di index = plugin yatim.
    tercatat = {p.get("scriptUrl") for p in plugins}
    sayap_dicek = (args.wing,) if args.wing else WINGS
    for wing in sayap_dicek:
        folder = ROOT / "plugins" / wing
        if not folder.is_dir():
            errors.append(f"folder plugins/{wing}/ tidak ada")
            continue
        for berkas in folder.rglob("*.js"):
            rel = berkas.relative_to(ROOT).as_posix()
            if rel not in tercatat:
                warnings.append(f"berkas tanpa entri index: {rel}")

    # Index per sayap harus sinkron.
    wings_meta = root.get("wings", {})
    for wing in sayap_dicek:
        path = ROOT / "index" / f"{wing}.json"
        if not path.is_file():
            errors.append(f"index/{wing}.json belum ada")
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:  # noqa: BLE001
            errors.append(f"index/{wing}.json tidak terbaca: {exc}")
            continue
        sub = [p for p in plugins if TYPE_WING.get(p.get("type")) == wing]
        if data.get("wing") != wing:
            errors.append(f"index/{wing}.json: field wing={data.get('wing')!r}")
        if data.get("count") != len(sub):
            errors.append(
                f"index/{wing}.json count={data.get('count')} tetapi index.json punya {len(sub)}"
            )
        if {p.get("id") for p in data.get("plugins", [])} != {p.get("id") for p in sub}:
            errors.append(f"index/{wing}.json tidak memuat id yang sama dengan index.json")
        if wings_meta.get(wing, {}).get("count") != len(sub):
            warnings.append(f"index.json wings.{wing}.count tidak sinkron")

    total = len(dipilih)
    if not args.quiet:
        print(f"Plugin: {total}" + (f" (sayap {args.wing})" if args.wing else ""))
        for wing in sayap_dicek:
            print(f"  {wing:6} {sum(1 for p in dipilih if TYPE_WING.get(p.get('type')) == wing)}")
    for w in warnings:
        print(f"PERINGATAN: {w}")
    for e in errors:
        print(f"GALAT: {e}")

    print(f"{total} plugin, {len(errors)} galat, {len(warnings)} peringatan")
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
