# Kouhi Plugins

Repositori plugin resmi dan mandiri untuk **Kouhi Reader**.
Setiap sumber adalah **satu berkas JavaScript** yang berjalan di sandbox QuickJS.
Tidak ada APK per situs, tidak ada izin Android tambahan, dan tidak ada proses
"unduh ekstensi" seperti Mihon/Tachiyomi.

**100 plugin** · 66 komik · 34 novel · 0 anime · 11 bahasa.
80 di antaranya hasil generate yang sudah diuji buka → daftar chapter → isi chapter.

> **Format.** Plugin di repo ini memakai format lama `KouhiPlugin`
> (`popular`, `latest`, `search`, `detail`, `chapters`, `content`) dengan
> global `kouhi.http` / `kouhi.html`. Kontrak `manifest` + `SourcePlugin`
> adalah format aplikasi yang lebih baru; jembatannya dijelaskan di
> [`docs/FORMAT.md`](docs/FORMAT.md). Jangan mencampur dua bentuk dalam
> satu berkas.

## Baca langsung, unduh hanya kalau kamu mau

- `popular`, `latest`, `search`, `detail`, dan `chapters` hanya mengambil HTML halaman.
- `content()` mengembalikan URL gambar atau teks. Reader memuat gambar **langsung dari
  jaringan** (streaming) dan menyimpannya di cache gambar.
- Unduhan offline **tidak pernah otomatis**. Tombol unduh per chapter dan
  "Unduh Semua" hanya berjalan saat kamu menekannya.
- Header `Referer` + `User-Agent` dikirim otomatis untuk CDN anti-hotlink.

## Satu kastil, tiga sayap

Repo ini satu, tetapi isinya dipisah menjadi tiga jalur yang tidak saling
menular:

```
plugins/
  novel/<slug>/plugin.js    plugin tipe NOVEL
  comic/<slug>/plugin.js    plugin tipe COMIC
  anime/<slug>/plugin.js    plugin tipe ANIME (belum ada)
index/
  novel.json                daftar plugin sayap novel
  comic.json                daftar plugin sayap komik
  anime.json                daftar plugin sayap anime (kosong)
index.json                  peta seluruh kastil
```

Aturannya:

1. **Satu plugin = satu berkas** di sayap yang cocok dengan `type`-nya.
   `tools/validate.py` menolak plugin yang salah sayap.
2. **Index per sayap.** Menambah atau merusak satu sayap hanya menulis ulang
   `index/<sayap>.json`; sayap lain tidak ikut berubah.
3. **Tidak ada impor antar-sayap.** Plugin tidak boleh membaca berkas plugin
   lain. Kalau butuh kode bersama, salin ke berkasnya sendiri.
4. **Kegagalan terkurung.** Plugin yang manifest/berkasnya rusak dilewati oleh
   validasi dan tidak boleh menghalangi sayap lain terbit.

Penjelasan lengkap ada di [`docs/WINGS.md`](docs/WINGS.md).

## Cara Memakai di Kouhi Reader

1. Buka tab **Jelajah** di Kouhi Reader.
2. Ketuk kartu **Plugin Mandiri**.
3. Ketuk **+ Pasang Repo Resmi Kouhi-Plugins** (atau tempel URL di bawah).
4. Ketuk **Muat** → pilih plugin → **Instal**. Tombol **Instal Semua** memasang
   seluruh repo sekaligus; kamu juga bisa memasang satu-satu sesuai selera.

```
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index.json
```

Kalau installer sudah mendukung index per sayap (lihat
[`docs/FORMAT.md`](docs/FORMAT.md)), kamu bisa memasang satu jalur saja:

```
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index/comic.json
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index/novel.json
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index/anime.json
```

Selama installer belum menerimanya, pakai `index.json` di atas; isinya sama,
hanya digabung.

> **Tidak menemukan situsmu?** Kouhi Reader punya **Sumber Web Kustom**: tempel alamat
> beranda situs WordPress/Madara di tab Jelajah dan situs itu langsung bisa dibaca tanpa
> plugin. Lihat `docs/CUSTOM_SOURCES.md` di repo Kouhi-Reader.

## Isi Repo

| Sayap | Jumlah | Contoh |
|-------|--------|--------|
| Komik | 66 | MangaDex (10 bahasa), Komik Station, Komikindo, Luvyaa, Noromax, Manhwa List, NarasiNinja, Rosyscans, Sasangeyou, APKOMIK, Ngomik, LINE Webtoon |
| Novel | 34 | AO3, RoyalRoad, ScribbleHub, Kakuyomu, Syosetu, Project Gutenberg, WBNovel, MeioNovel, dan puluhan situs novel terjemahan |
| Anime | 0 | menunggu kontrak `stream()` di app; lihat `plugins/anime/README.md` |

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
# 2. Lihat rencana (tidak menulis apa pun)
python3 tools/generate_plugins.py --tambah --dry-run
# 3. Generate plugin + perbarui index.json dan index/<sayap>.json
python3 tools/generate_plugins.py --tambah
# 4. Periksa hasilnya
python3 tools/validate.py
```

Tanpa `--tambah`, generator tidak menambah kandidat baru; ini mencegah
155 kandidat yang belum diverifikasi ikut terbit sekaligus. `--rebuild`
hanya menulis ulang plugin `generated` yang sudah ada.

Generator menulis ke `plugins/<sayap>/<slug>/plugin.js` sesuai `type` di katalog.
Situs bertipe `ANIME` sengaja dilewati karena mesin universal belum punya
pembaca stream; plugin anime harus ditulis tangan.

### Situs dengan API/struktur khusus

```bash
python3 tools/new_plugin.py --wing comic --name "Nama Situs" \
  --url https://situs.example --lang id
```

Perintah itu membuat `plugins/comic/<slug>/plugin.js` dari template sayap,
menghitung `sha256`, dan menambahkan entri ke index sayap yang benar. Setelah
itu:

1. Edit `plugins/<sayap>/<slug>/plugin.js` (selector, URL, header).
2. Uji langsung ke situsnya tanpa aplikasi:
   `node tools/uji/jalan.js plugins/<sayap>/<slug>/plugin.js`
3. `python3 tools/refresh_sha.py` lalu `python3 tools/validate.py`.
4. Uji juga di Kouhi Reader: Jelajah → plugin → Populer → chapter → isi.

Spesifikasi lengkap ada di repo utama `Oundayou/Kouhi-Reader`
(`docs/PLUGIN-MODEL.md`) dan di [`docs/FORMAT.md`](docs/FORMAT.md) repo ini
(pemetaan format lama ke kontrak aplikasi).

## Memeriksa Repo

```bash
python3 tools/validate.py            # path, tipe, sha256, id dobel, index sayap
python3 tools/validate.py --wing comic
python3 tools/refresh_sha.py         # hitung ulang sha256 setelah plugin diedit
python3 tools/render_sources_md.py   # tulis ulang docs/SOURCES.md dari index.json

node tools/uji/jalan.js plugins/novel/indowebnovel-id/plugin.js  # uji live
```

`tools/uji/` meniru `kouhi.http` dan `kouhi.html` di Node, lalu menjalankan
populer, terbaru, cari, detail, daftar bab, dan isi bab terhadap situs asli.
Rinciannya di [`tools/uji/README.md`](tools/uji/README.md).

### Pantau perubahan situs

```bash
python3 tools/pantau/pantau.py --dasar   # rekam kondisi awal (sekali)
python3 tools/pantau/pantau.py           # periksa + bandingkan
python3 tools/pantau/pantau.py --terima  # terima kondisi baru setelah dicek
python3 tools/pantau/pantau.py --ringkas # ringkasan pendek untuk alert
```

Laporan ditulis ke `pantau/terakhir.md` (tidak ikut repo). Dua lapis isinya:
kondisi sekarang (domain hidup/mati dan plugin yang gagal) dan perubahan
dibanding rekaman dasar: domain pindah, daftar/bab/isi kosong, jumlah turun
drastis, sampul atau ringkasan hilang, dan bentuk isi yang berubah. Kode keluar
0/1/2 dipakai untuk memicu notifikasi. Rinciannya di
[`tools/pantau/README.md`](tools/pantau/README.md).

Validasi tidak menyentuh jaringan. Kalau satu entri rusak, perintah berhenti
dengan daftar galat, tetapi berkas sayap lain tidak diubah.

## Catatan Domain

Domain situs baca sering berpindah. Tiga sumber lama (`komiku.id`, `kiryuu.id`,
`mangakakalot.com`) sudah mati dan karena itu **dihapus** dari index; kandidat
pengganti tetap tersimpan di `tools/catalog.json` untuk diuji ulang nanti. Setiap
plugin generate punya `verified: true` bila lolos uji hidup (populer → chapter → isi).

Dua plugin tulisan tangan (Des 2026) menyimpan catatan domainnya sendiri:

- `plugins/comic/01-komiku-asia` — Komiku kini dilayani dari mirror
  `01.komiku.asia` (frontend React Server Components; data dibaca dari muatan
  JSON halaman, bukan kartu HTML).
- `plugins/novel/indowebnovel-id` — situs mengumumkan pindah ke
  `indowebnovel.com`. Tautan bab dipakai apa adanya, jadi perpindahan domain
  tidak memutus plugin; hanya `BASE` (beranda/katalog/cari) yang perlu diubah
  kalau `.id` berhenti melayani.
