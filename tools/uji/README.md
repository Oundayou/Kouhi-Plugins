# Uji plugin tanpa aplikasi

Folder ini menjalankan `plugin.js` langsung di Node, meniru `kouhi` yang
dipakai Kouhi Reader:

| Tiruan | Perilaku |
| --- | --- |
| `kouhi.http.get(url)` | sinkron, lewat `curl` dengan UA ponsel, 25 dtk |
| `kouhi.html.selectText(html, sel)` | daftar teks elemen |
| `kouhi.html.selectAttr(html, sel, attr)` | daftar nilai atribut |

`html.js` berisi parser HTML kecil + pencocok selector. Yang didukung: tag,
`#id`, `.kelas`, `[atribut]`, gabungan, dan keturunan (spasi). Tidak ada
pseudo-class, `>`, atau koma — cukup untuk selector yang dipakai plugin.

## Menjalankan

```bash
node tools/uji/jalan.js plugins/novel/indowebnovel-id/plugin.js
node tools/uji/jalan.js plugins/comic/01-komiku-asia/plugin.js --cari "solo leveling"
```

Tahap yang diuji: `popular`, `latest`, `search`, `detail`, `chapters`,
`content`. Keluar dengan kode 1 bila ada tahap kosong atau galat.

Kata kunci uji dicoba berurutan (`one piece`, `shadow`, `solo`, `love`) supaya
situs yang memang tidak punya judul tertentu tidak dianggap rusak.

## Batas

- Tidak menguji tampilan di aplikasi atau `stream()` (belum ada di app).
- Selector yang lolos di sini belum tentu lolos bila mesin HTML app memakai
  aturan berbeda; jalankan juga uji manual di app saat mesin JS-nya aktif.
- Hasil `content` untuk komik hanya memeriksa jumlah URL gambar, bukan apakah
  gambarnya benar-benar terunduh.
