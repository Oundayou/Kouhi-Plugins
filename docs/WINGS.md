# Satu Kastil, Tiga Sayap

Repo ini tumbuh sebagai satu tempat, tetapi tiga jalur kontennya dipisah
supaya satu situs rusak tidak menjatuhkan yang lain.

```
index.json                  peta kastil: nama + sayap + jumlah
index/novel.json            daftar plugin sayap novel
index/comic.json            daftar plugin sayap komik
index/anime.json            daftar plugin sayap anime
plugins/novel/<slug>/       plugin tipe NOVEL
plugins/comic/<slug>/       plugin tipe COMIC
plugins/anime/<slug>/       plugin tipe ANIME
```

## Kenapa dipisah

Plugin berisi selector dan URL situs. Situs berubah, selector patah, dan
plugin itu gagal. Yang tidak boleh ikut gagal: sayap lain, index lain, dan
proses validasi.

Karena itu setiap sayap punya empat batas:

| Batas | Isi | Akibat kalau rusak |
|---|---|---|
| Berkas | satu plugin satu `.js` | hanya plugin itu yang dilepas runtime |
| Folder | `plugins/<sayap>/` | plugin salah tipe ditolak validasi |
| Index | `index/<sayap>.json` | sayap lain tidak ditulis ulang |
| Perintah | `--wing <sayap>` | pemeriksaan bisa dibatasi ke satu sayap |

## Aturan yang dipegang

1. **Tipe harus cocok dengan folder.**
   `NOVEL` hanya di `plugins/novel/`, `COMIC` hanya di `plugins/comic/`,
   `ANIME` hanya di `plugins/anime/`.
2. **Satu plugin, satu berkas.** Jangan membuat satu plugin yang melayani
   dua tipe sekaligus.
3. **Tidak ada impor antar-plugin.** Kode bersama disalin ke berkas masing-
   masing, bukan diambil dari plugin lain.
4. **Index sayap adalah sumber kebenaran sayap itu.** Entri di `index.json`
   harus sama dengan entri di `index/<sayap>.json`.
5. **Perubahan kecil tidak membangun ulang seluruh kastil.** Generator dan
   scaffolder hanya menulis sayap yang disentuh, lalu menyegarkan
   `index/<sayap>.json` dan peta `index.json`.

## Alur kerja

```bash
# Lihat kesehatan seluruh kastil
python3 tools/validate.py

# Hanya satu sayap
python3 tools/validate.py --wing novel

# Tambah plugin tulisan tangan ke sayap yang benar
python3 tools/new_plugin.py --wing comic --name "Nama Situs" \
  --url https://situs.example --lang id

# Tambah plugin dari tema umum (katalog)
python3 tools/generate_plugins.py --tambah --dry-run
python3 tools/generate_plugins.py --tambah

# Segarkan daftar yang dibaca manusia
python3 tools/render_sources_md.py
```

## Yang belum ada

Sayap `anime` sudah punya folder dan index kosong, tetapi app belum punya
pembaca stream Media3/resolver WebView. Kontrak plugin anime karena itu
belum dibekukan; lihat `plugins/anime/README.md` dan `docs/FORMAT.md`.
Jangan mengisi sayap anime dengan plugin setengah jalan sebelum kontraknya
disepakati.
