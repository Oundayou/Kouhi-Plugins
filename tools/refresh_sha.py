#!/usr/bin/env python3
"""Hitung ulang sha256 semua entri index setelah plugin.js diedit tangan.

Dipakai setiap kali berkas plugin diubah di luar generator. Aman dijalankan
berkali-kali: hanya menulis bila ada nilai yang berubah.

    python3 tools/refresh_sha.py [--dry-run]
"""
from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"
WINGS = ("comic", "novel", "anime")


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def tulis(path: Path, data) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    kering = "--dry-run" in sys.argv
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    plugin = index.get("plugins", [])
    berubah = 0
    hilang = 0
    for entri in plugin:
        script = ROOT / entri.get("scriptUrl", "")
        if not script.is_file():
            hilang += 1
            continue
        baru = sha256(script)
        if entri.get("sha256") != baru:
            print(f"~ {entri.get('id')}: {str(entri.get('sha256'))[:12]}… -> {baru[:12]}…")
            entri["sha256"] = baru
            berubah += 1

    if not kering and berubah:
        tulis(INDEX, index)
        by_id = {p.get("id"): p for p in plugin}
        for wing in WINGS:
            path = ROOT / "index" / f"{wing}.json"
            if not path.is_file():
                continue
            data = json.loads(path.read_text(encoding="utf-8"))
            for entri in data.get("plugins", []):
                segar = by_id.get(entri.get("id"))
                if segar:
                    entri["sha256"] = segar["sha256"]
            tulis(path, data)

    print(
        f"{berubah} sha diperbarui, {hilang} berkas tidak ditemukan"
        + (" (dry-run)" if kering else "")
    )
    return 0 if not hilang else 1


if __name__ == "__main__":
    raise SystemExit(main())
