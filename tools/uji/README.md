# Uji plugin tanpa aplikasi

Folder ini menjalankan `plugin.js` langsung di Node, meniru `kouhi` yang
dipakai Kouhi Reader:

| Tiruan | Perilaku |
| --- | --- |
| `kouhi.http.get(url)` | sinkron, lewat `curl` dengan UA ponsel, 25 dtk (bisa diatur lewat `KOUHI_TIMEOUT_MS`) |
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

Untuk mesin yang sama dalam bentuk JSON (dipakai `tools/pantau`):

```bash
node tools/uji/uji.js plugins/comic/01-komiku-asia/plugin.js
node tools/uji/uji.js plugins/comic/01-komiku-asia/plugin.js --cepat --seri "https://..."
```

`--cepat` melewati halaman `latest` dan memakai batas waktu 8 dtk. `--seri`
menyuruh penguji memakai halaman seri tertentu, supaya perbandingan antar hari
memakai judul yang sama. Tanpa `--seri`, penguji memilih kandidat pertama yang
punya judul dan minimal dua bab, dan melewati halaman seperti `random`, `coins`,
`genre`, atau `disclaimer`.

## Memantau perubahan

`tools/pantau/pantau.py` memakai `uji.js` untuk menjalankan semua plugin secara
berkala dan membandingkan hasilnya dengan rekaman dasar. Lihat
[`../pantau/README.md`](../pantau/README.md).

## Batas

- Tidak menguji tampilan di aplikasi atau `stream()` (belum ada di app).
- Selector yang lolos di sini belum tentu lolos bila mesin HTML app memakai
  aturan berbeda; jalankan juga uji manual di app saat mesin JS-nya aktif.
- Hasil `content` untuk komik hanya memeriksa jumlah URL gambar, bukan apakah
  gambarnya benar-benar terunduh.
