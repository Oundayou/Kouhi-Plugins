#!/usr/bin/env python3
"""Pantau plugin: domain pindah, struktur berubah, isi hilang.

Cara kerja
1. Cek domain tiap plugin (curl): kode HTTP, host akhir setelah redirect, TLS.
2. Jalankan plugin lewat `tools/uji/uji.js` (Node): populer, terbaru, cari,
   detail, bab, isi. Hasilnya JSON dengan jumlah dan contoh.
3. Bandingkan dengan rekaman dasar (`tools/pantau/dasar.json`).
4. Tulis laporan Markdown + ringkasan JSON, dan keluarkan kode keluar:
   0 aman, 1 ada yang perlu dilihat, 2 ada yang kritis.

Pemakaian
    python3 tools/pantau/pantau.py --dasar          # rekam kondisi sekarang
    python3 tools/pantau/pantau.py                  # periksa + bandingkan
    python3 tools/pantau/pantau.py --ringkas        # ringkasan pendek (untuk alert)
    python3 tools/pantau/pantau.py --lengkap        # ikut halaman "terbaru"
    python3 tools/pantau/pantau.py --plugin id.kouhi.01-komiku-asia
    python3 tools/pantau/pantau.py --terima         # jadikan hasil ini dasar baru
    python3 tools/pantau/pantau.py --tanpa-node     # hanya cek domain

Hasil ditulis ke `pantau/terakhir.md`, `pantau/riwayat/terakhir.json`,
`pantau/riwayat/YYYY-MM-DDTHHMM.json`, dan `pantau/perubahan.md`.
`--terima` sebaiknya dipakai setelah perubahan diperiksa dan diterima.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
INDEX = ROOT / "index.json"
PETA = ROOT / "tools" / "pantau"
DASAR = PETA / "dasar.json"
KELUARAN = ROOT / "pantau"
UA = (
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
)

KRITIS = "kritis"
PERHATIAN = "perhatian"
INFO = "info"


def sekarang() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def hari_ini() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def jam_ini() -> str:
    return datetime.now(timezone.utc).strftime("%H%M")


def baca_json(path: Path, bawaan=None):
    if not path.is_file():
        return bawaan
    return json.loads(path.read_text(encoding="utf-8"))


def tulis_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def host_of(url: str) -> str:
    return re.sub(r"^https?://", "", url or "").split("/")[0].lower().replace("www.", "")


AKHIRAN_GANDA = {"co", "com", "org", "net", "ac", "gov", "or", "ne", "go", "edu", "web", "sch"}


POLA_DAFTAR = re.compile(
    r"/(manga|comic|komik|series|novel)s?/|(\?|&)(s|q|search|order|orderby|m_orderby|sort)=",
    re.I,
)


def situs_of(host: str) -> str:
    """Apex situs: m.webtoons.com dan www.webtoons.com sama-sama webtoons.com.

    Subdomain ponsel/redirect internal bukan pindah domain; yang dianggap
    pindah hanya kalau apex-nya berubah (lagoonscans.com -> lagoonscans.net).
    """
    bagian = [b for b in (host or "").lower().strip(".").split(".") if b]
    if len(bagian) < 2:
        return ".".join(bagian)
    if len(bagian) >= 3 and bagian[-2] in AKHIRAN_GANDA:
        return ".".join(bagian[-3:])
    return ".".join(bagian[-2:])


def cek_domain(url: str) -> dict:
    perintah = [
        "curl", "-sS", "-L", "-o", "/dev/null", "-m", "10",
        "-A", UA, "--compressed",
        "-w", "%{http_code}\t%{url_effective}\t%{time_total}",
        url,
    ]
    proses = subprocess.run(perintah, capture_output=True, text=True)
    keluaran = (proses.stdout or "").strip()
    galat = (proses.stderr or "").strip()
    bagian = keluaran.split("\t") if keluaran else []
    kode = bagian[0] if bagian else "000"
    akhir = bagian[1] if len(bagian) > 1 else ""
    lama = float(bagian[2]) if len(bagian) > 2 else 0.0

    kelas = "lain"
    if kode.startswith("2"):
        kelas = "hidup"
    elif kode.startswith("3"):
        kelas = "pindah"
    elif kode in ("403", "429", "503"):
        kelas = "terlindung"
    elif kode in ("404", "410"):
        kelas = "tidak-ada"
    elif kode.startswith("5"):
        kelas = "server-error"
    elif kode == "000":
        teks = galat.lower()
        if "resolve" in teks or "name or service" in teks:
            kelas = "dns-mati"
        elif "ssl" in teks or "tls" in teks:
            kelas = "tls"
        elif "timed out" in teks or "timeout" in teks:
            kelas = "timeout"
        else:
            kelas = "mati"

    akhir_host = host_of(akhir) if akhir else None
    return {
        "kode": kode,
        "kelas": kelas,
        "hostAkhir": akhir_host,
        "pindah": bool(akhir_host and akhir_host != host_of(url)),
        "detik": round(lama, 2),
        "galat": galat[:200] or None,
    }


def uji_plugin(script: Path, lambat: bool = False, seri: str | None = None) -> dict:
    if not script.is_file():
        return {"galat": ["berkas plugin tidak ada"], "tahap": {}, "http": []}
    perintah = ["node", str(ROOT / "tools" / "uji" / "uji.js"), str(script)]
    if not lambat:
        perintah.append("--cepat")
    if seri:
        perintah.extend(["--seri", seri])
    proses = subprocess.run(
        perintah,
        capture_output=True,
        text=True,
        timeout=300,
        env={**__import__("os").environ, "KOUHI_TIMEOUT_MS": "25000" if lambat else "8000"},
    )
    teks = (proses.stdout or "").strip()
    if not teks:
        return {
            "galat": [f"uji.js gagal: {(proses.stderr or '').strip()[:200]}"],
            "tahap": {},
            "http": [],
        }
    try:
        return json.loads(teks)
    except json.JSONDecodeError:
        return {"galat": ["keluaran uji.js bukan JSON"], "tahap": {}, "http": []}


def kesehatan(hasil: dict) -> tuple[Counter, list[tuple[str, list[str]]]]:
    """Ringkasan kondisi saat ini, terlepas dari perbandingan."""
    domain = Counter()
    gagal = []
    for p in hasil.values():
        domain[(p.get("domain") or {}).get("kelas") or "?"] += 1
        if p.get("galat"):
            gagal.append((p["nama"], p["galat"]))
    return domain, gagal


def persen(dulu: float, kini: float) -> int:
    if not dulu:
        return 0
    return int(round((kini - dulu) * 100.0 / dulu))


def banding(entri: dict, kini: dict, dulu: dict) -> list[dict]:
    """Hasilkan temuan dari perbandingan satu plugin."""
    temuan: list[dict] = []

    def tambah(tingkat, aspek, pesan):
        temuan.append(
            {
                "id": entri["id"],
                "nama": entri["name"],
                "tingkat": tingkat,
                "aspek": aspek,
                "pesan": pesan,
            }
        )

    # --- domain ---
    d0 = (dulu or {}).get("domain") or {}
    d1 = kini.get("domain") or {}

    # Dilaporkan tanpa perlu dasar: situs yang mengalihkan ke domain lain berarti
    # plugin masih menunjuk alamat lama dan harus diperbarui. Ini yang dulu
    # terlewat kalau dasar belum pernah direkam atau sudah direkam setelah pindah.
    if d1.get("pindah") and d1.get("hostAkhir") and situs_of(d1["hostAkhir"]) != situs_of(host_of(entri["baseUrl"])):
        dulu_host = (d0 or {}).get("hostAkhir")
        ekor = f" (dasar: {dulu_host})" if dulu_host and dulu_host != d1["hostAkhir"] else ""
        tambah(
            PERHATIAN,
            "domain",
            f"pindah ke {d1['hostAkhir']}{ekor}; baseUrl plugin masih "
            f"{host_of(entri['baseUrl'])} — perlu diperbarui",
        )

    # Halaman plugin yang berakhir di host lain: tanda paling awal situs pindah.
    # Diperiksa dari catatan HTTP pengujian, tanpa perlu dasar.
    host_dasar = host_of(entri["baseUrl"])
    host_pindah = set()
    for h in (kini.get("http") or []):
        akhir = h.get("akhir") or ""
        if not akhir:
            continue
        host = host_of(akhir)
        if (
            host
            and situs_of(host) != situs_of(host_dasar)
            and POLA_DAFTAR.search(h.get("url") or "")
        ):
            host_pindah.add(host)
    for host in sorted(host_pindah):
        tambah(
            PERHATIAN,
            "domain",
            f"halaman dialihkan ke {host}; baseUrl plugin masih {host_dasar} "
            "— perlu diperbarui",
        )

    if d0 and d1:
        if d0.get("kelas") in ("hidup", "terlindung") and d1.get("kelas") in (
            "dns-mati", "mati", "tls", "timeout",
        ):
            tambah(KRITIS, "domain", f"domain tidak menjawab lagi ({d1.get('kelas')})")
        elif d0.get("kelas") == "hidup" and d1.get("kelas") == "terlindung":
            tambah(INFO, "domain", "mulai menolak bot (403/429/503), situs belum tentu mati")
        elif d0.get("kelas") in ("dns-mati", "mati", "tls", "timeout") and d1.get(
            "kelas"
        ) in ("hidup", "terlindung"):
            tambah(INFO, "domain", f"domain menjawab lagi (dulu {d0.get('kelas')})")

    # --- struktur & isi ---
    t0 = (dulu or {}).get("tahap") or {}
    t1 = kini.get("tahap") or {}

    for nama in ("popular", "latest"):
        a = t0.get(nama) or {}
        b = t1.get(nama) or {}
        if b.get("dilewati"):
            continue
        if b.get("galat") and not a.get("galat"):
            tambah(KRITIS, "daftar", f"{nama} gagal: {b.get('galat')}")
        elif a.get("jumlah") and not b.get("jumlah"):
            tambah(KRITIS, "daftar", f"{nama} kosong padahal dulu {a.get('jumlah')} judul")
        elif a.get("jumlah") and b.get("jumlah"):
            turun = persen(a["jumlah"], b["jumlah"])
            if turun <= -60:
                tambah(
                    PERHATIAN,
                    "daftar",
                    f"{nama} turun {abs(turun)}% ({a['jumlah']} -> {b['jumlah']})",
                )
            if a.get("sampul") and not b.get("sampul"):
                tambah(PERHATIAN, "daftar", f"{nama}: sampul hilang semua")
            if b.get("aneh") and b.get("jumlah") and b["aneh"] * 2 >= b["jumlah"]:
                tambah(
                    PERHATIAN,
                    "daftar",
                    f"{nama}: {b['aneh']} dari {b['jumlah']} judul tampak halaman galat",
                )

    # Perbandingan yang bergantung pada seri hanya adil bila seri ujinya sama;
    # kalau seri berganti, jumlah bab/gambar bisa berbeda tanpa situs rusak.
    seri0 = ((t0.get("detail") or {}).get("url")) or ""
    seri1 = ((t1.get("detail") or {}).get("url")) or ""
    sebanding = bool(seri0) and seri0 == seri1

    a = t0.get("detail") or {}
    b = t1.get("detail") or {}
    if (b.get("galat") or b.get("kosong")) and not (a.get("galat") or a.get("kosong")):
        tambah(KRITIS, "detail", f"halaman seri tidak terbaca: {b.get('galat') or 'null'}")
    elif a.get("judul") and not b.get("judul"):
        tambah(KRITIS, "detail", "judul seri tidak ditemukan lagi")
    elif sebanding:
        if a.get("ringkasan") and not b.get("ringkasan"):
            tambah(PERHATIAN, "detail", "ringkasan hilang")
        if a.get("genre") and not b.get("genre"):
            tambah(PERHATIAN, "detail", "genre tidak terbaca")
        if a.get("sampul") and not b.get("sampul"):
            tambah(PERHATIAN, "detail", "sampul hilang")

    a = t0.get("bab") or {}
    b = t1.get("bab") or {}
    if b.get("galat") and not a.get("galat"):
        tambah(KRITIS, "bab", f"daftar bab gagal: {b.get('galat')}")
    elif a.get("jumlah") and not b.get("jumlah"):
        tambah(KRITIS, "bab", f"daftar bab kosong padahal dulu {a.get('jumlah')} bab")
    elif a.get("jumlah") and b.get("jumlah") and sebanding:
        turun = persen(a["jumlah"], b["jumlah"])
        if turun <= -40:
            tambah(
                PERHATIAN,
                "bab",
                f"jumlah bab turun {abs(turun)}% ({a['jumlah']} -> {b['jumlah']})",
            )
        n0, n1 = a.get("nomorMax"), b.get("nomorMax")
        if isinstance(n0, (int, float)) and isinstance(n1, (int, float)) and n1 < n0:
            tambah(
                PERHATIAN,
                "bab",
                f"nomor bab tertinggi turun ({int(n0)} -> {int(n1)}), kemungkinan bab dihapus",
            )

    a = t0.get("isi") or {}
    b = t1.get("isi") or {}
    if b.get("galat") and not a.get("galat"):
        tambah(KRITIS, "isi", f"isi bab gagal: {b.get('galat')}")
    elif a.get("tipe") and b.get("tipe") and a["tipe"] != b["tipe"]:
        tambah(PERHATIAN, "isi", f"bentuk isi berubah: {a['tipe']} -> {b['tipe']}")
    elif a.get("tipe") and not b.get("tipe"):
        tambah(PERHATIAN, "isi", "isi bab tidak terbaca lagi")
    elif b.get("tipe") == "IMAGES" and a.get("jumlah") and b.get("jumlah") and sebanding:
        turun = persen(a["jumlah"], b["jumlah"])
        if turun <= -40:
            tambah(
                PERHATIAN,
                "isi",
                f"jumlah gambar turun {abs(turun)}% ({a['jumlah']} -> {b['jumlah']})",
            )

    # Galat baru yang belum pernah tercatat.
    galat0 = set((dulu or {}).get("galat") or [])
    for g in kini.get("galat") or []:
        if g in galat0:
            continue
        tahap = g.split(":")[0].strip().lower()
        # Jangan ulangi hal yang sudah dilaporkan di atas sebagai temuan.
        if any(tahap and tahap in t["pesan"].lower() for t in temuan):
            continue
        tambah(PERHATIAN, "lain", g)

    # Permintaan HTTP yang gagal di dalam plugin (halaman tambahan, gambar, API).
    gagal = {}
    for p in kini.get("http") or []:
        kode = str(p.get("kode") or "")
        if kode and not (kode.startswith("2") or kode.startswith("3")):
            gagal[kode] = gagal.get(kode, 0) + 1
    for kode, n in sorted(gagal.items()):
        tambah(INFO, "http", f"{n} permintaan internal gagal (kode {kode})")

    # Buang temuan kembar (mis. galat pencarian yang sama dicoba empat kata).
    unik = []
    terlihat = set()
    for t2 in temuan:
        kunci = (t2["id"], t2["tingkat"], t2["aspek"], t2["pesan"])
        if kunci in terlihat:
            continue
        terlihat.add(kunci)
        unik.append(t2)
    return unik


def periksa_satu(
    entri: dict, lambat: bool = False, tanpa_node: bool = False, seri: str | None = None
) -> dict:
    base = entri.get("baseUrl") or ""
    script = ROOT / (entri.get("scriptUrl") or "")
    hasil = {"id": entri["id"], "nama": entri["name"], "baseUrl": base}
    hasil["domain"] = cek_domain(base)
    if not tanpa_node and hasil["domain"].get("kelas") in (
        "hidup", "terlindung", "pindah", "tidak-ada",
    ):
        uji = uji_plugin(script, lambat, seri)
        hasil["tahap"] = uji.get("tahap") or {}
        hasil["galat"] = uji.get("galat") or []
        hasil["http"] = uji.get("http") or []
    return hasil


def jalankan(args) -> int:
    index = baca_json(INDEX, {"plugins": []})
    entri = index.get("plugins", [])
    if args.plugin:
        entri = [p for p in entri if p["id"] == args.plugin or p["id"].endswith(args.plugin)]
        if not entri:
            print(f"Plugin tidak ditemukan: {args.plugin}", file=sys.stderr)
            return 2

    dasar = baca_json(DASAR, {"plugin": {}}).get("plugin", {})
    plugins = entri if args.semua else [p for p in entri if not p.get("nsfw")]

    keluaran_progres = sys.stderr if args.ringkas else sys.stdout
    print(f"Memeriksa {len(plugins)} plugin (pekerja {args.pekerja})", file=keluaran_progres, flush=True)
    hasil: dict[str, dict] = {}
    selesai = 0
    with ThreadPoolExecutor(max_workers=args.pekerja) as pool:
        tugas = {
            pool.submit(
                periksa_satu, p, args.lengkap, args.tanpa_node,
                None if args.dasar else (
                    ((dasar.get(p["id"]) or {}).get("tahap") or {})
                    .get("detail", {})
                    .get("url")
                ),
            ): p
            for p in plugins
        }
        for future in as_completed(tugas):
            p = tugas[future]
            try:
                satu = future.result()
            except Exception as exc:  # noqa: BLE001
                satu = {
                    "id": p["id"],
                    "nama": p["name"],
                    "baseUrl": p.get("baseUrl"),
                    "domain": {"kode": "000", "kelas": "gagal", "galat": str(exc)[:200]},
                }
            hasil[p["id"]] = satu
            selesai += 1
            if selesai % 10 == 0:
                print(f"  {selesai}/{len(plugins)}", file=keluaran_progres, flush=True)

    temuan: list[dict] = []
    if not args.dasar:
        for pid, satu in hasil.items():
            if pid in dasar:
                temuan.extend(banding(next(p for p in entri if p["id"] == pid), satu, dasar[pid]))

    urut = lambda daftar: sorted(daftar, key=lambda x: (x["nama"], x["pesan"]))
    kritis = urut([t for t in temuan if t["tingkat"] == KRITIS])
    perhatian = urut([t for t in temuan if t["tingkat"] == PERHATIAN])
    info = urut([t for t in temuan if t["tingkat"] == INFO])

    KELUARAN.mkdir(parents=True, exist_ok=True)
    waktu = sekarang()
    domain_kini, gagal_kini = kesehatan(hasil)
    garis = []
    tulis = garis.append
    tulis(f"# Pantau Plugin — {hari_ini()}")
    tulis("")
    if args.dasar:
        tulis(f"Rekaman dasar dibuat {waktu} dari {len(hasil)} plugin.")
        tulis("Perubahan dihitung mulai pemeriksaan berikutnya.")
    else:
        tulis(f"{len(hasil)} plugin diperiksa {waktu}. Rekaman dasar: "
              f"{len(dasar)} plugin.")
        tulis("")
        tulis(f"- Kritis: **{len(kritis)}** | Perlu dilihat: **{len(perhatian)}** | Info: **{len(info)}**")
        tulis(f"- Aman (tidak ada temuan): **{len(hasil) - len({t['id'] for t in temuan})}**")
        tulis("")

    tulis("## Kondisi sekarang")
    tulis("")
    tulis("- Domain: " + ", ".join(f"{k} {v}" for k, v in domain_kini.most_common()))
    tulis(f"- Plugin dengan tahap gagal: **{len(gagal_kini)}** dari {len(hasil)}")
    tulis("")
    if gagal_kini:
        for nama, daftar in sorted(gagal_kini):
            tulis(f"- {nama}: {'; '.join(daftar)[:180]}")
        tulis("")

        def bagian(judul, daftar):
            if not daftar:
                return
            tulis(f"## {judul}")
            tulis("")
            for t in daftar:
                tulis(f"- **{t['nama']}** `{t['id']}` — {t['pesan']}")
            tulis("")

        bagian("Kritis — plugin tidak bisa dipakai", kritis)
        bagian("Perlu dilihat", perhatian)
        bagian("Info", info)

        lambat = [
            p for p in hasil.values()
            if any(float(h.get("ms") or 0) > 8000 for h in (p.get("http") or []))
        ]
        if lambat:
            tulis("## Lambat (> 8 detik per permintaan)")
            tulis("")
            for p in sorted(lambat, key=lambda x: x["nama"]):
                tulis(f"- {p['nama']} `{p['id']}`")
            tulis("")

        rusak = [p for p in hasil.values() if p.get("galat")]
        if rusak:
            tulis("## Catatan per plugin")
            tulis("")
            for p in sorted(rusak, key=lambda x: x["nama"]):
                tulis(f"- {p['nama']} `{p['id']}`: {'; '.join(p['galat'])[:200]}")
            tulis("")

    (KELUARAN / "terakhir.md").write_text("\n".join(garis) + "\n", encoding="utf-8")

    rekaman = {"format": "kouhi-pantau-hasil", "version": 1, "waktu": waktu,
               "dasar": args.dasar, "temuan": temuan, "plugin": hasil}
    tulis_json(KELUARAN / "riwayat" / "terakhir.json", rekaman)
    tulis_json(KELUARAN / "riwayat" / f"{hari_ini()}T{jam_ini()}.json", rekaman)

    # Arsip perubahan: hanya temuan, supaya riwayatnya bisa dibaca berurutan.
    if not args.dasar and temuan:
        arsip = KELUARAN / "perubahan.md"
        baru = not arsip.exists()
        with arsip.open("a", encoding="utf-8") as f:
            if baru:
                f.write("# Riwayat perubahan plugin\n\n")
            f.write(f"## {waktu}\n\n")
            for ting in (KRITIS, PERHATIAN, INFO):
                for t2 in temuan:
                    if t2["tingkat"] == ting:
                        f.write(f"- **{ting}** · {t2['nama']} `{t2['id']}` — {t2['pesan']}\n")
            f.write("\n")

    if args.dasar or args.terima:
        tulis_json(
            DASAR,
            {"format": "kouhi-pantau-dasar", "version": 1, "dibuat": waktu,
             "plugin": {k: {"domain": v.get("domain"), "tahap": v.get("tahap"),
                            "galat": v.get("galat")} for k, v in hasil.items()}},
        )

    if args.ringkas:
        catatan = ""
        if gagal_kini:
            catatan = (
                f" ({len(gagal_kini)} plugin memang sudah gagal sebelumnya, "
                "lihat pantau/terakhir.md)"
            )
        if kritis:
            print(f"KRITIS — kritis {len(kritis)}, perhatian {len(perhatian)}, info {len(info)}")
            for t2 in (kritis + perhatian)[:10]:
                print(f"- {t2['nama']}: {t2['pesan']}")
        elif perhatian:
            print(f"PERLU DILIHAT — perhatian {len(perhatian)}, info {len(info)}")
            for t2 in perhatian[:10]:
                print(f"- {t2['nama']}: {t2['pesan']}")
        elif info:
            print(f"AMAN — tidak ada kerusakan; {len(info)} catatan info{catatan}")
            for t2 in info[:10]:
                print(f"- {t2['nama']}: {t2['pesan']}")
        else:
            print(f"AMAN — {len(hasil)} plugin diperiksa, tidak ada perubahan.{catatan}")
        return 2 if kritis else (1 if perhatian else 0)

    print(f"\nKritis {len(kritis)}, perlu dilihat {len(perhatian)}, info {len(info)}")
    for t in kritis[:10]:
        print(f"  ! {t['nama']}: {t['pesan']}")
    if args.dasar or args.terima:
        print(f"Rekaman dasar ditulis: {DASAR.relative_to(ROOT)}")
    if args.json:
        print(json.dumps(temuan, ensure_ascii=False))
    return 2 if kritis else (1 if perhatian else 0)


def main() -> int:
    ap = argparse.ArgumentParser(description="Pantau domain dan struktur plugin.")
    ap.add_argument("--plugin", help="hanya satu id plugin")
    ap.add_argument("--semua", action="store_true", help="ikutkan plugin NSFW")
    ap.add_argument("--pekerja", type=int, default=8)
    ap.add_argument(
        "--lengkap", action="store_true",
        help="pakai batas waktu normal dan ikut uji 'latest' (lebih lambat)",
    )
    ap.add_argument("--dasar", action="store_true", help="rekam kondisi sekarang sebagai dasar")
    ap.add_argument("--terima", action="store_true", help="terima hasil ini sebagai dasar baru")
    ap.add_argument("--tanpa-node", action="store_true", help="hanya cek domain")
    ap.add_argument("--json", action="store_true", help="cetak temuan JSON di akhir")
    ap.add_argument("--ringkas", action="store_true", help="cetak ringkasan pendek saja")
    return jalankan(ap.parse_args())


if __name__ == "__main__":
    raise SystemExit(main())
