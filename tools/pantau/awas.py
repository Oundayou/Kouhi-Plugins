#!/usr/bin/env python3
"""Awas cepat: periksa domain semua plugin saja, tanpa menguji strukturnya.

Dipakai oleh automation supaya pemeriksaan ringan bisa jalan beberapa kali
sehari. Yang dicari hanya dua hal:

1. domain yang pindah (redirect berakhir di host lain), dan
2. domain yang tadinya sehat sekarang tidak menjawab.

Uji struktur dan isi tetap tugas `pantau.py` (09.00 dan 21.00).

    python3 tools/pantau/awas.py [--pekerja 10] [--json]

Keluar dengan 0 kalau tidak ada temuan, 1 kalau ada.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INDEX = ROOT / "index.json"
DASAR = ROOT / "tools" / "pantau" / "dasar.json"

SEHAT = ("hidup", "terlindung", "pindah")


def muat_pantau():
    """Pakai ulang cek_domain/host_of dari pantau.py supaya aturannya satu."""
    spec = importlib.util.spec_from_file_location(
        "pantau_awas", ROOT / "tools" / "pantau" / "pantau.py"
    )
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def baca(path: Path, bawaan):
    if not path.is_file():
        return bawaan
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    ap = argparse.ArgumentParser(description="Periksa domain plugin saja (cepat).")
    ap.add_argument("--pekerja", type=int, default=10)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    pantau = muat_pantau()
    index = baca(INDEX, {"plugins": []})
    dasar = (baca(DASAR, {}) or {}).get("plugin") or {}
    plugins = index.get("plugins", [])

    def periksa(p):
        return p, pantau.cek_domain(p.get("baseUrl") or "")

    hasil = []
    with ThreadPoolExecutor(max_workers=max(1, args.pekerja)) as kolam:
        for p, d in kolam.map(periksa, plugins):
            hasil.append((p, d))

    temuan = []
    for p, d in hasil:
        host_dasar = pantau.host_of(p.get("baseUrl") or "")
        kelas = d.get("kelas")
        akhir = d.get("hostAkhir")
        if d.get("pindah") and akhir and pantau.situs_of(akhir) != pantau.situs_of(host_dasar):
            temuan.append(
                {
                    "id": p["id"],
                    "nama": p["name"],
                    "aspek": "domain",
                    "pesan": f"halaman dialihkan ke {akhir}; baseUrl plugin masih "
                    f"{host_dasar} — perlu diperbarui",
                }
            )
            continue
        lama = ((dasar.get(p["id"]) or {}).get("domain") or {}).get("kelas")
        if lama in SEHAT and kelas not in SEHAT:
            temuan.append(
                {
                    "id": p["id"],
                    "nama": p["name"],
                    "aspek": "domain",
                    "pesan": f"domain tidak menjawab lagi ({kelas})",
                }
            )

    if args.json:
        print(json.dumps(temuan, ensure_ascii=False))
    else:
        if not temuan:
            print(f"AMAN — {len(plugins)} domain diperiksa, tidak ada yang pindah atau mati.")
        else:
            print(f"TEMUAN — {len(temuan)} dari {len(plugins)} plugin perlu dilihat:")
            for t in temuan:
                print(f"- {t['nama']}: {t['pesan']}")
    return 1 if temuan else 0


if __name__ == "__main__":
    raise SystemExit(main())
