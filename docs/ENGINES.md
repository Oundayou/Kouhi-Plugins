# Mesin Plugin Universal

Repo ini tidak menyimpan satu APK per situs seperti Mihon/Tachiyomi. Semua sumber
adalah **satu berkas JavaScript** yang berjalan di sandbox QuickJS milik Kouhi Reader.
Artinya: pasang repo sekali, semua situs langsung bisa dibaca. Tidak ada unduhan
ekstensi, tidak ada izin Android tambahan, dan tidak ada proses instalasi per situs.

## Tiga mesin

| Engine | Cocok untuk | Penanda khas |
|--------|-------------|--------------|
| `madara` | Situs WordPress + tema Madara (banyak situs novel & komik) | `wp-manga-chapter`, `manga-views`, `.page-item-detail` |
| `mangathemesia` | Situs dengan tema MangaThemesia | `.listupd .bsx`, `.eplister`, `#readerarea` |
| `lightnovelwp` | Situs novel WordPress + LightNovelWP | `m_orderby`, `.novel-item`, `.text-left` |
| `wp` | WordPress umum / tema kustom yang masih server-rendered | `wp-content`, `article`, `.entry-title` |

Mesin yang dipakai setiap plugin tercatat di `index/<sayap>.json` pada field
`engine`. Plugin yang ditulis tangan (MangaDex, AO3, XKCD, dsb.) memakai
`"engine": "khusus"`.

## Alur generate

```bash
# 1. Perbarui daftar situs (nama, baseUrl, bahasa, tipe, engine)
$EDITOR tools/catalog.json

# 2. Lihat rencana tanpa menulis apa pun
python3 tools/generate_plugins.py --tambah --dry-run

# 3. Tulis plugin baru + perbarui index.json dan index/<sayap>.json
python3 tools/generate_plugins.py --tambah

# 4. Tulis ulang semua plugin hasil generate (mis. setelah mengubah template)
python3 tools/generate_plugins.py --rebuild

# 5. Periksa path, hash, dan index sayap
python3 tools/validate.py
```

Tanpa `--tambah`, tidak ada kandidat baru yang ditulis. `--rebuild` hanya
menyentuh plugin yang sudah bertanda `"generated": true`.

Generator hanya menulis sayap `COMIC` dan `NOVEL`. Situs bertipe `ANIME`
dilewati karena mesin universal tidak punya pembaca stream; tulis plugin
anime dengan tangan saat kontraknya siap. Generator tidak pernah menyentuh
plugin tulisan tangan (`"generated": false`).

## Prinsip "baca langsung, unduh pilihan"

- `popular`, `latest`, `search`, `detail`, `chapters` hanya mengambil HTML halaman.
- `content()` mengembalikan URL gambar / teks. Reader memuat gambar langsung dari
  jaringan (streaming) dan menyimpannya di cache gambar Coil.
- Unduhan offline **tidak pernah otomatis**. Tombol unduh per chapter dan
  "Unduh Semua" di layar Detail hanya berjalan saat pengguna menekannya.
- Header `Referer` dikirim otomatis untuk CDN anti-hotlink.

## Menambah situs yang belum ada

1. Buka beranda situs, lihat apakah HTML-nya server-rendered (View Source: ada
   daftar judul, bukan kosong).
2. Tentukan engine dari tabel di atas.
3. Tambahkan satu objek ke `tools/catalog.json`:

```json
{
  "name": "Nama Situs",
  "baseUrl": "https://situs.example",
  "lang": "id",
  "type": "COMIC",
  "engine": "madara"
}
```

4. Jalankan generator, lalu uji di Kouhi Reader: buka Jelajah → plugin → Populer.

Situs yang memuat konten lewat JavaScript murni (SPA, API tertutup, Cloudflare
ketat) butuh plugin khusus, bukan mesin universal. Tambahkan plugin tulisan
tangan lewat `python3 tools/new_plugin.py --wing <sayap> …`; berkasnya lahir di
`plugins/<sayap>/<slug>/plugin.js` dan index sayap yang benar.
