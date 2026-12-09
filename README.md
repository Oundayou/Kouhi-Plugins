# Kouhi Plugins

Repositori plugin resmi dan mandiri untuk **Kouhi Reader** (`Kouhi Plugin API v1`).
Semua plugin berjalan di dalam sandbox QuickJS; tidak ada APK terpisah per sumber.

## Cara Memakai di Kouhi Reader

1. Buka tab **Jelajah** di Kouhi Reader.
2. Ketuk kartu **Plugin Mandiri**.
3. Ketuk **+ Pasang Repo Resmi Kouhi-Plugins** (atau tempel URL di bawah).
4. Ketuk **Muat** → pilih plugin → **Instal**. Tombol **Instal Semua** memasang seluruh repo sekaligus.

```
https://raw.githubusercontent.com/Oundayou/Kouhi-Plugins/main/index.json
```

## Plugin Tersedia (23)

### Komik

| ID | Nama | Bahasa | Sumber |
|----|------|--------|--------|
| `id.kouhi.mangadex` | MangaDex (Indonesia) | `id` | `https://mangadex.org` |
| `en.kouhi.mangadex` | MangaDex (English) | `en` | `https://mangadex.org` |
| `ja.kouhi.mangadex` | MangaDex (日本語) | `ja` | `https://mangadex.org` |
| `ko.kouhi.mangadex` | MangaDex (한국어) | `ko` | `https://mangadex.org` |
| `zh.kouhi.mangadex` | MangaDex (中文) | `zh` | `https://mangadex.org` |
| `es.kouhi.mangadex` | MangaDex (Español) | `es` | `https://mangadex.org` |
| `fr.kouhi.mangadex` | MangaDex (Français) | `fr` | `https://mangadex.org` |
| `pt.kouhi.mangadex` | MangaDex (Português) | `pt-br` | `https://mangadex.org` |
| `ru.kouhi.mangadex` | MangaDex (Русский) | `ru` | `https://mangadex.org` |
| `vi.kouhi.mangadex` | MangaDex (Tiếng Việt) | `vi` | `https://mangadex.org` |
| `id.kouhi.komiku` | Komiku | `id` | `https://komiku.id` |
| `id.kouhi.kiryuu` | Kiryuu | `id` | `https://kiryuu.id` |
| `en.kouhi.mangakakalot` | Mangakakalot | `en` | `https://mangakakalot.com` |
| `id.kouhi.webtoons` | LINE Webtoon (Indonesia) | `id` | `https://www.webtoons.com` |
| `en.kouhi.webtoons` | LINE Webtoon (English) | `en` | `https://www.webtoons.com` |
| `en.kouhi.xkcd` | XKCD | `en` | `https://xkcd.com` |

### Novel

| ID | Nama | Bahasa | Sumber |
|----|------|--------|--------|
| `id.kouhi.meionovel` | MeioNovel | `id` | `https://meionovel.id` |
| `en.kouhi.scribblehub` | ScribbleHub | `en` | `https://www.scribblehub.com` |
| `jp.kouhi.kakuyomu` | Kakuyomu (カクヨム) | `ja` | `https://kakuyomu.jp` |
| `jp.kouhi.syosetu` | Syosetu (小説家になろう) | `ja` | `https://syosetu.com` |
| `en.kouhi.royalroad` | RoyalRoad | `en` | `https://www.royalroad.com` |
| `en.kouhi.ao3` | Archive of Our Own (AO3) | `multi` | `https://archiveofourown.org` |
| `en.kouhi.gutendex` | Project Gutenberg (Gutendex) | `en` | `https://gutendex.com` |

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

## Menambah Plugin Baru

1. Salin `TEMPLATE_plugin.js` ke `plugins/<id>/plugin.js`.
2. Tambahkan entri di `index.json` (isi `sha256` dengan hash berkas plugin).
3. Hitung hash: `sha256sum plugins/<id>/plugin.js`.
4. Spesifikasi lengkap ada di repo utama `Oundayou/Kouhi-Reader` (`docs/PLUGIN_SDK.md`).
