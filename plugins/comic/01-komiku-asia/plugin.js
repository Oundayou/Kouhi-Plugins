// Plugin Kouhi Reader — Komiku
// Ditulis tangan. Komiku (2026) memakai frontend React Server Components:
// daftar komik tidak ada sebagai HTML kartu, melainkan sebagai muatan JSON
// di dalam halaman. Karena itu data diambil dari muatan tersebut.
//
// Fakta situs (dicek 12 Des 2026):
//   - katalog   : /browse?sort=popular|update&page=N  (server-side, 20 judul/hal)
//   - pencarian : /browse?q=kata&page=N
//   - halaman   : /manga/<slug>
//   - bab       : /read/id/<slug>/ch<n>-<id>
//   - muatan    : "comics":[{...}] di beranda & katalog,
//                 "chapters":[{n,title,id}] di halaman seri,
//                 "pages":[{url}] di halaman bab
//
// Domain 01.komiku.asia adalah mirror yang dipakai index plugin lain. Kalau
// mirror berganti, cukup ubah BASE.

const BASE = "https://01.komiku.asia";

function ambil(url) {
  try {
    return kouhi.http.get(url) || "";
  } catch (e) {
    return "";
  }
}

function teks(html, selector) {
  try {
    return (kouhi.html.selectText(html, selector) || []).map(rapikan);
  } catch (e) {
    return [];
  }
}

function atribut(html, selector, nama) {
  try {
    return kouhi.html.selectAttr(html, selector, nama) || [];
  } catch (e) {
    return [];
  }
}

function rapikan(nilai) {
  return String(nilai == null ? "" : nilai)
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Muatan RSC menyimpan tanda kutip sebagai \" sehingga perlu dibuka dulu
// sebelum bisa dibaca dengan pola biasa.
function muatan(html) {
  return String(html || "").replace(/\\"/g, '"');
}

function potong(teks, awal, akhir) {
  const i = teks.indexOf(awal);
  if (i < 0) return null;
  const mulai = i + awal.length;
  const j = teks.indexOf(akhir, mulai);
  if (j < 0) return null;
  return teks.slice(mulai, j);
}

function mutlak(url) {
  const nilai = rapikan(url);
  if (!nilai) return null;
  if (/^https?:\/\//i.test(nilai)) return nilai;
  if (nilai.indexOf("//") === 0) return "https:" + nilai;
  if (nilai.charAt(0) === "/") return BASE + nilai;
  return BASE + "/" + nilai;
}

// Satu blok "comics" berisi banyak objek berurutan. Dipisah per kemunculan
// "slug", lalu judul dan sampul diambil dari potongan yang sama.
function daftarKomik(html) {
  const data = muatan(html);
  const potongan = data.split('"slug":"');
  const hasil = [];
  const sudah = new Set();
  for (let i = 1; i < potongan.length; i++) {
    const blok = potongan[i];
    const slug = blok.slice(0, blok.indexOf('"'));
    if (!slug || sudah.has(slug) || slug.indexOf("/") >= 0) continue;
    const judul = potong(blok, '"title":"', '"');
    const sampul = potong(blok, '"coverUrl":"', '"');
    if (!judul || !sampul || !/^https?:\/\//.test(sampul)) continue;
    sudah.add(slug);
    hasil.push({
      url: BASE + "/manga/" + slug,
      title: rapikan(judul),
      coverUrl: sampul
    });
  }
  return hasil;
}

function slugDari(url) {
  const bersih = String(url || "").split("?")[0].split("#")[0].replace(/\/+$/, "");
  return bersih.split("/").pop() || "";
}

// Pasangan .meta-label / .meta-value (Type, Chapter Terbaru, Score, Status,
// Author, Artist) selalu sejajar indeksnya.
function meta(html, label) {
  const labels = teks(html, ".meta-label");
  const nilai = teks(html, ".meta-value");
  const dicari = rapikan(label).toLowerCase();
  for (let i = 0; i < labels.length; i++) {
    if (labels[i].toLowerCase() === dicari) {
      return (nilai[i] || "").replace(/\s*\[[^\]]*\]\s*$/, "") || null;
    }
  }
  return null;
}

const KouhiPlugin = {
  popular(page) {
    const p = page > 0 ? page : 1;
    return daftarKomik(ambil(BASE + "/browse?sort=popular&page=" + p)).slice(0, 40);
  },

  latest(page) {
    const p = page > 0 ? page : 1;
    return daftarKomik(ambil(BASE + "/browse?sort=update&page=" + p)).slice(0, 40);
  },

  search(query, page) {
    const kata = rapikan(query);
    const p = page > 0 ? page : 1;
    if (!kata) return this.popular(p);
    const url = BASE + "/browse?q=" + encodeURIComponent(kata) + "&page=" + p;
    return daftarKomik(ambil(url)).slice(0, 40);
  },

  detail(seriesUrl) {
    // Hanya /manga/<slug> yang halaman seri. Halaman lain (mis. /browse)
    // juga 200 dan punya <h1>, jadi dicek dari bentuk URL-nya.
    if (String(seriesUrl || "").indexOf("/manga/") < 0) return null;
    const html = ambil(seriesUrl);
    if (!html) return null;
    const data = muatan(html);
    const judul = teks(html, "h1")[0] || null;
    const sampul =
      mutlak(atribut(html, "img.cover-image", "src")[0]) ||
      mutlak(atribut(html, 'meta[property="og:image"]', "content")[0]);
    const ringkasan = potong(data, '"synopsis":"', '","');
    const jenis = meta(html, "Type");
    const status = meta(html, "Status");
    // Halaman selain seri (mis. /browse) tetap 200 tetapi tanpa data ini.
    if (!judul && !ringkasan) return null;
    return {
      title: judul,
      author: meta(html, "Author"),
      artist: meta(html, "Artist"),
      synopsis: ringkasan ? rapikan(ringkasan) : null,
      genres: teks(html, ".dgenre-chip").slice(0, 20),
      status: [jenis, status].filter(Boolean).join(" · ") || null,
      coverUrl: sampul
    };
  },

  chapters(seriesUrl) {
    const html = ambil(seriesUrl);
    if (!html) return [];
    const data = muatan(html);
    const slug = slugDari(seriesUrl);
    const pola = /"n":(\d+),"title":"([^"]*)","releasedLabel":"[^"]*","releasedAt":\d+,"id":(\d+)/g;
    const hasil = [];
    const sudah = new Set();
    let cocok;
    while ((cocok = pola.exec(data)) !== null) {
      const n = parseInt(cocok[1], 10);
      const id = cocok[3];
      const url = BASE + "/read/id/" + slug + "/ch" + n + "-" + id;
      if (sudah.has(url)) continue;
      sudah.add(url);
      hasil.push({
        url,
        name: rapikan(cocok[2]) || "Chapter " + n,
        number: isNaN(n) ? null : n
      });
    }
    return hasil;
  },

  content(chapterUrl) {
    const html = ambil(chapterUrl);
    if (!html) throw new Error("Halaman bab tidak bisa dibuka");
    const data = muatan(html);
    const urls = [];
    const pola = /"index":\d+,"url":"([^"]+)"/g;
    let cocok;
    while ((cocok = pola.exec(data)) !== null) {
      if (!urls.includes(cocok[1])) urls.push(cocok[1]);
    }
    if (!urls.length) {
      // Cadangan: gambar langsung dari halaman, tanpa ikon dan pemuat.
      const src = atribut(html, "img", "src");
      for (const url of src) {
        const bersih = mutlak(url);
        if (!bersih) continue;
        if (/loading\.gif|logo|icon|avatar/i.test(bersih)) continue;
        if (!/\.(jpe?g|png|webp|gif)(\?|$)/i.test(bersih)) continue;
        urls.push(bersih);
      }
    }
    if (!urls.length) throw new Error("Tidak ada gambar di halaman ini");
    return {
      type: "IMAGES",
      urls,
      headers: { Referer: BASE + "/" }
    };
  }
};

if (typeof module !== "undefined" && module.exports) module.exports = KouhiPlugin;
