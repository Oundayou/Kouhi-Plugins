# Format Plugin: Repo vs Aplikasi

Dokumen ini untuk siapa pun yang mengerjakan sisi aplikasi (Kouhi Reader).
Tujuannya satu: **jangan menebak bentuk data**. Repo ini dan kontrak
aplikasi memakai dua bentuk yang berbeda, dan jembatannya harus eksplisit.

Diperbarui: 12 Desember 2026, repo `Oundayou/Kouhi-Plugins` branch
`overhaul/castle-3-wings`.

## Ringkas

| | Repo ini | Aplikasi (kontrak v1) |
|---|---|---|
| Bentuk berkas | global `var KouhiPlugin = { ... }` | `manifest` + fungsi yang diekspor |
| Sandbox | `kouhi.http.get`, `kouhi.html.selectText/selectAttr` | `fetch`, `parseHtml`, `storage`, `log` |
| Metadata | entri di `index.json` / `index/<sayap>.json` | `PluginManifest` |
| Tipe | `COMIC` / `NOVEL` / `ANIME` | `MediaType.COMIC` / `NOVEL` / `ANIME` |
| Isi bab | `content()` → `IMAGES` atau `TEXT` | `pages()` / `content()` / `stream()` |
| Status runtime | sudah dipakai 100 plugin | mesin eksekusi belum ada (P2) |

**Fakta:** semua 100 plugin di repo memakai bentuk lama. Tidak ada satu pun
yang mengekspor `manifest`. Karena itu jangan memuat berkas repo ini
seolah-olah kontrak v1; sediakan adapter.

## Metadata di repo

Satu entri `index.json`:

```json
{
  "id": "en.kouhi.akazascans-org",
  "name": "Akaza Scans",
  "version": "1.0.0",
  "apiVersion": 1,
  "type": "COMIC",
  "lang": "en",
  "baseUrl": "https://akazascans.org",
  "scriptUrl": "plugins/comic/akazascans-org/plugin.js",
  "sha256": "9ed0…8219",
  "iconUrl": "https://akazascans.org/favicon.ico",
  "description": "…",
  "engine": "wp",
  "nsfw": false,
  "generated": true,
  "verified": true,
  "format": "legacy"
}
```

Catatan penting:

- `apiVersion: 1` adalah **versi skema index repo**, bukan tanda bahwa
  berkasnya memakai kontrak `manifest` v1. Selalu periksa `format`.
- `format: "legacy"` berarti berkas memakai global `KouhiPlugin`.
- `scriptUrl` selalu `plugins/<sayap>/<slug>/plugin.js`.
- `sha256` adalah hash berkas saat index ditulis. Periksa ulang setelah unduh.
- Repo tidak mencantumkan lisensi per plugin. Jangan mengarang lisensi;
  tampilkan `NOASSERTION` atau minta pemilik repo menambahkannya.
- `hosts` tidak ada. Plugin lama boleh memanggil host apa pun lewat
  `kouhi.http.get`. Aplikasi tetap harus menegakkan allow-list; lihat
  bagian "Izin host".

## Bentuk plugin lama

```js
var KouhiPlugin = {
  popular(page) { … },          // -> [{ url, title, coverUrl }]
  latest(page) { … },
  search(query, page) { … },
  detail(seriesUrl) { … },      // -> { title, author, artist, synopsis, genres[], status, coverUrl }
  chapters(seriesUrl) { … },    // -> [{ url, name, number }]
  content(chapterUrl) { … }     // -> { type: "IMAGES", urls[], headers? }
                                //    { type: "TEXT", html }
};
```

Tidak ada `module.exports`, tidak ada `manifest`, tidak ada `id` internal.
**URL adalah id.** `seriesUrl` dan `chapterUrl` adalah URL absolut yang
dikembalikan fungsi sebelumnya.

## Pemetaan ke `SourcePlugin`

| Lama | Baru | Catatan |
|---|---|---|
| `popular(page)` | `popular(page)` | bungkus hasil ke `Page<PluginSeries>` |
| `latest(page)` | `latest(page)` | fallback ke `popular` bila tidak ada |
| `search(q, page)` | `search(q, page)` | `q` kosong → `popular` |
| `detail(url)` | `series(url)` | `PluginSeries.id = url` |
| `chapters(url)` | `chapters(url)` | `PluginChapter.id = url`, `title = name` |
| `content(url)` `TEXT` | `content(url)` | kembalikan HTML apa adanya |
| `content(url)` `IMAGES` | `pages(url)` | satu `PluginPage` per URL, `index` mulai 0 |
| `content(url)` `VIDEO` | `stream(url)` | **belum ada di repo**; usulan di bawah |

Bentuk item lama → baru:

```text
{ url, title, coverUrl }                    -> PluginSeries(id=url, title, coverUrl)
{ url, name, number }                       -> PluginChapter(id=url, title=name, number)
{ type:"IMAGES", urls[], headers? }         -> List<PluginPage>(imageUrl, headers)
{ type:"TEXT", html }                       -> String
```

`PluginManifest` dirakit dari entri index:

```text
id        <- index.id
name      <- index.name
version   <- index.version
license   <- index.license ?: "NOASSERTION"
type      <- index.type.lowercase() -> MediaType
languages <- setOf(index.lang)
hosts     <- hasil pemindaian (lihat di bawah)
homepage  <- index.baseUrl
sha256    <- index.sha256
```

## Izin host

Kontrak aplikasi hanya mengizinkan domain di `manifest.hosts`. Plugin lama
tidak mendeklarasikannya. Jangan otomatis mengizinkan semua host.

Usulan yang aman, dan bisa diuji tanpa jaringan:

1. Ambil host dari `baseUrl`.
2. Pindai kode plugin untuk literal `https?://…` dan tambahkan host-nya
   (CDN gambar, API, domain alternatif).
3. Tampilkan daftar host + potongan sha256 di layar izin. Pengguna
   menyetujui sebelum plugin aktif.
4. Tolak panggilan ke host di luar daftar saat runtime, bukan hanya
   memperingatkan.

CDN gambar sering berbeda domain dari situs. Kalau host CDN tidak masuk
daftar, gambar akan gagal walau daftar chapter berhasil.

## Isolasi

Satu plugin harus mendapat runtime sendiri. Plugin yang crash, hang, atau
melanggar izin host dilepas dari registry; plugin lain tetap jalan. Ini
sejalan dengan pemisahan sayap di repo:

- `plugins/novel/`, `plugins/comic/`, `plugins/anime/` tidak saling impor;
- `index/<sayap>.json` bisa dipasang terpisah;
- satu index sayap rusak tidak menghalangi sayap lain diunduh.

## Usulan kontrak anime (belum dibekukan)

Repo belum punya plugin anime dan aplikasi belum punya pemutar stream.
Jangan menganggap bagian ini final. Usulan minimal agar sayap anime bisa
mulai diisi:

```js
content(episodeUrl) {
  return {
    type: "VIDEO",
    streams: [
      { url: "https://…/720p.m3u8", quality: "720p",
        headers: { "Referer": "https://situs/" },
        subtitles: [{ url: "https://…/id.vtt", language: "id", label: "Indonesia" }] }
    ]
  };
}
```

Adapter memetakan `streams[0]` ke `PluginStream` (atau seluruh daftar bila
kontrak aplikasi diperluas). Resolver embed/WebView tetap tanggung jawab
aplikasi, bukan plugin. Sampai `stream()` benar-benar ada, folder
`plugins/anime/` sengaja kosong.

## Pertanyaan yang perlu diputuskan di sisi aplikasi

1. Apakah installer menerima `index/<sayap>.json` (tanpa `wings`) sama
   seperti `index.json`?
2. Bagaimana lisensi ditampilkan bila index tidak punya field `license`?
3. Apakah `hosts` dipindai otomatis lalu disetujui, atau plugin lama
   ditolak sampai repo menambahkan field `hosts`?
4. Apakah `stream()` tunggal cukup, atau perlu daftar kualitas?
5. Batas waktu dan memori per panggilan: 30 detik / 16 MB seperti draf
   P2, atau berbeda?
