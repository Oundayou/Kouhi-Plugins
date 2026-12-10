# Kouhi Plugins

Repositori plugin resmi dan mandiri untuk **Kouhi Reader** (`Kouhi Plugin API v1`).
Setiap sumber adalah **satu berkas JavaScript** yang berjalan di sandbox QuickJS.
Tidak ada APK per situs, tidak ada izin Android tambahan, dan tidak ada proses
"unduh ekstensi" seperti Mihon/Tachiyomi. Pasang repo sekali — semua sumber langsung
bisa dibaca.

**100 plugin** · 66 komik · 34 novel · 11 bahasa · 80 sumber hasil generate yang
sudah diuji buka → daftar chapter → isi chapter.

## Baca langsung, unduh hanya kalau kamu mau

- `popular`, `latest`, `search`, `detail`, dan `chapters` hanya mengambil HTML halaman.
- `content()` mengembalikan URL gambar atau teks. Reader memuat gambar **langsung dari
  jaringan** (streaming) dan menyimpannya di cache gambar.
- Unduhan offline **tidak pernah otomatis**. Tombol unduh per chapter dan
  "Unduh Semua" hanya berjalan saat kamu menekannya.
- Header `Referer` + `User-Agent` dikirim otomatis untuk CDN anti-hotlink.

## Cara Memakai di Kouhi Reader

1. Buka tab **Jelajah** di Kouhi Reader.
2. Ketuk kartu **Plugin Mandiri**.
3. Ketuk **+ Pasang Repo Resmi Kouhi-Plugins** (atau tempel URL di bawah).
4. Ketuk **Muat** → pilih plugin → **Instal**. Tombol **Instal Semua** memasang
   seluruh repo sekaligus; kamu juga bisa memasang satu-satu sesuai selera.

```
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index.json
```

> **Tidak menemukan situsmu?** Kouhi Reader punya **Sumber Web Kustom**: tempel alamat
> beranda situs WordPress/Madara di tab Jelajah dan situs itu langsung bisa dibaca tanpa
> plugin. Lihat `docs/CUSTOM_SOURCES.md` di repo Kouhi-Reader.

## Isi Repo

| Jenis | Jumlah | Contoh |
|-------|--------|--------|
| Komik | 66 | MangaDex (10 bahasa), Komik Station, Komikindo, Luvyaa, Noromax, Manhwa List, NarasiNinja, Rosyscans, Sasangeyou, APKOMIK, Ngomik, LINE Webtoon |
| Novel | 34 | AO3, RoyalRoad, ScribbleHub, Kakuyomu, Syosetu, Project Gutenberg, WBNovel, MeioNovel, dan puluhan situs novel terjemahan |

Daftar lengkap nama + domain + mesin ada di [`docs/SOURCES.md`](docs/SOURCES.md).
Berkas mesin universal ada di [`tools/universal_plugin.js.tmpl`](tools/universal_plugin.js.tmpl),
penjelasan lengkap di [`docs/ENGINES.md`](docs/ENGINES.md).

## Yang Diimplementasikan Setiap Plugin

| Fungsi | Wajib | Keterangan |
|--------|-------|------------|
| `popular(page)` | disarankan | Daftar populer; fallback ke `search("", page)` |
| `latest(page)` | disarankan | Daftar terbaru; fallback ke `search("", page)` |
| `search(query, page)` | **wajib** | Pencarian berhalaman |
| `detail(seriesUrl)` | opsional | Metadata: `title`, `author`, `artist`, `synopsis`, `genres[]`, `status`, `coverUrl` |
| `chapters(seriesUrl)` | **wajib** | Daftar chapter |
| `content(chapterUrl)` | **wajib** | `{ type: "IMAGES", urls, headers? }` atau `{ type: "TEXT", html }` |

`content()` boleh mengembalikan `headers` (mis. `Referer`) untuk CDN yang menolak hotlink.
Kouhi Reader juga menambahkan `Referer` + `User-Agent` otomatis saat mengunduh gambar.

## Menambah Plugin

### Situs dengan tema umum (Madara / MangaThemesia / LightNovelWP / WordPress)

```bash
# 1. Tambah satu objek ke tools/catalog.json
# 2. Lihat rencana
python3 tools/generate_plugins.py --dry-run
# 3. Generate plugin + perbarui index.json (sha256 otomatis)
python3 tools/generate_plugins.py
```

### Situs dengan API/struktur khusus

1. Salin `TEMPLATE_plugin.js` ke `plugins/<id>/plugin.js`.
2. Tambahkan entri di `index.json` (isi `sha256` dengan hash berkas plugin).
3. Hitung hash: `sha256sum plugins/<id>/plugin.js`.
4. Spesifikasi lengkap ada di repo utama `Oundayou/Kouhi-Reader` (`docs/PLUGIN_SDK.md`).

## Catatan Domain

Domain situs baca sering berpindah. Tiga sumber lama (`komiku.id`, `kiryuu.id`,
`mangakakalot.com`) sudah mati dan karena itu **dihapus** dari index; kandidat
pengganti tetap tersimpan di `tools/catalog.json` untuk diuji ulang nanti. Setiap
plugin generate punya `verified: true` bila lolos uji hidup (populer → chapter → isi).
