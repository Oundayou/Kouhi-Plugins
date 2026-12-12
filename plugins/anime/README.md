# Sayap Anime

Folder ini sengaja **kosong**. Sayapnya sudah disiapkan, kontraknya belum.

## Kenapa belum ada plugin

Tiga hal harus ada lebih dulu:

1. `stream(chapterId): PluginStream?` benar-benar dijalankan aplikasi.
2. Resolver embed/WebView atau pemutar Media3 untuk URL video.
3. Kesepakatan bentuk `content()` untuk video (lihat `docs/FORMAT.md`).

Tanpa ketiganya, plugin anime hanya bisa mengembalikan teks halaman embed,
bukan video yang bisa ditonton. Itu bukan plugin yang jujur.

## Saat kontraknya siap

```bash
python3 tools/new_plugin.py --wing anime --name "Nama Situs" \
  --url https://situs.example --lang id
```

Lalu tulis `popular`, `latest`, `search`, `detail`, `chapters`, dan
`content()` yang mengembalikan stream video. Jangan menaruh plugin anime di
`plugins/comic/` atau `plugins/novel/`; validasi akan menolaknya.

## Kandidat situs

Daftar kandidat (Otakudesu, Samehadaku, Kuramanime, Anoboy, Lopanime,
Nimegami, dan donghua) ada di kit privat `~/projects/kouhi-plugins/catalog/`.
Katalog itu tidak ikut repo publik ini.
