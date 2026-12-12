# Pantau Plugin

Memeriksa semua plugin secara berkala dan memberi tahu kalau ada yang berubah:
domain pindah, halaman mati, selector berhenti cocok, daftar bab kosong, atau
isi bab tidak terbaca lagi.

## Apa yang diperiksa

| Lapis | Cara | Contoh temuan |
| --- | --- | --- |
| Domain | `curl -L` ke `baseUrl` | DNS mati, sertifikat rusak, 403/429/503, redirect ke host lain |
| Daftar | `popular(1)`, `latest(1)`, `search()` | jumlah judul turun drastis atau nol, sampul hilang |
| Detail | `detail(url)` | judul/ringkasan/genre/sampul tidak terbaca |
| Bab | `chapters(url)` | daftar bab kosong, turun > 40%, nomor tertinggi turun |
| Isi | `content(bab)` | gambar kosong, jumlah gambar turun > 40%, teks terlalu pendek, bentuk berubah |
| Jaringan | catatan HTTP tiap plugin | permintaan internal gagal (404/403/5xx), permintaan > 8 detik |

Plugin dijalankan lewat `tools/uji/uji.js`, jadi yang diuji adalah kode plugin
yang benar-benar dipakai aplikasi, bukan tebakan selector.

## Dua lapis laporan

1. **Kondisi sekarang** — selalu ditulis: berapa domain hidup/mati, dan plugin
   mana yang tahapnya gagal saat ini. Ini potret, bukan perubahan.
2. **Perubahan** — dibandingkan dengan rekaman dasar: domain pindah/mati,
   daftar/bab/isi kosong atau turun, sampul hilang, dan seterusnya.

Perubahan kecil sengaja tidak dilaporkan supaya tidak berisik; potret kondisi
tetap lengkap di `pantau/terakhir.md`.

## Tingkat temuan

| Tingkat | Arti |
| --- | --- |
| **kritis** | plugin tidak bisa dipakai: domain mati, daftar/bab/isi kosong, judul hilang |
| **perhatian** | masih jalan tetapi menurun: daftar turun > 60%, bab turun > 40%, sampul/ringkasan hilang, bentuk isi berubah |
| **info** | belum tentu rusak: mulai menolak bot, domain pindah |

Kode keluar: `0` aman, `1` ada perhatian, `2` ada kritis — bisa dipakai untuk
memicu notifikasi.

## Pemakaian

```bash
# rekam kondisi sekarang sebagai pembanding (sekali, lalu setelah perubahan diterima)
python3 tools/pantau/pantau.py --dasar

# pemeriksaan rutin
python3 tools/pantau/pantau.py

# satu plugin saja
python3 tools/pantau/pantau.py --plugin id.kouhi.01-komiku-asia

# hanya domain, tanpa menjalankan plugin (cepat)
python3 tools/pantau/pantau.py --tanpa-node

# pemeriksaan penuh: ikut halaman "terbaru" dan batas waktu normal (lambat)
python3 tools/pantau/pantau.py --lengkap

# hanya plugin tertentu
python3 tools/pantau/pantau.py --plugin id.kouhi.01-komiku-asia

# terima kondisi baru setelah diperiksa, supaya tidak diperingatkan terus
python3 tools/pantau/pantau.py --terima
```

Keluaran:

| Berkas | Isi |
| --- | --- |
| `pantau/terakhir.md` | laporan terbaru, dikelompokkan per tingkat |
| `pantau/riwayat/terakhir.json` | hasil mentah pemeriksaan terakhir |
| `pantau/riwayat/YYYY-MM-DDTHHMM.json` | arsip tiap pemeriksaan (tidak saling menimpa) |
| `pantau/perubahan.md` | riwayat perubahan saja, ditulis berurutan |
| `tools/pantau/dasar.json` | rekaman dasar yang dibandingkan (ikut di-commit) |

`pantau/` masuk `.gitignore`; `dasar.json` sengaja ikut repo supaya
pembandingnya sama di semua mesin.

## Menjadwalkan

Pemeriksaan tidak butuh server khusus; cukup dijalankan berkala oleh penjadwal
apa pun yang bisa memanggil perintah dan membaca kode keluar.

```cron
# setiap hari 09.00, log menumpuk di pantau/cron.log
0 9 * * * cd /path/ke/Kouhi-Plugins && python3 tools/pantau/pantau.py --ringkas >> pantau/cron.log 2>&1
```

Kode keluar `2` (ada kritis) atau `1` (ada perhatian) bisa dipakai untuk memicu
notifikasi. `--ringkas` mencetak ringkasan satu blok, cocok untuk pesan masuk.

## Batas yang perlu diketahui

- Pemeriksaan biasa memakai mode cepat: hanya halaman populer + cari + detail +
  bab + isi, batas waktu 8 detik per permintaan. Pakai `--lengkap` untuk ikut
  halaman "terbaru" dengan batas waktu normal.
- Plugin NSFW tidak diperiksa kecuali diberi `--semua`.
- Situs yang memakai JavaScript untuk menggambar halaman bisa terlihat "kosong"
  padahal hidup; temuan seperti ini perlu dicek manual sebelum dianggap rusak.
- Situs yang menolak bot (403/429/503) tidak dianggap mati.
- Perubahan kecil (mis. 20 → 18 judul) sengaja tidak dilaporkan agar tidak
  berisik.
- Rekaman dasar tidak diperbarui otomatis saat ada temuan; pakai `--terima`
  setelah perubahan diperiksa, supaya peringatan tidak hilang sendiri.
