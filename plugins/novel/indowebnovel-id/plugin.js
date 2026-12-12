// Plugin Kouhi Reader — IndoWebNovel
// Ditulis tangan, bukan hasil generate: tema ZNovel punya markup sendiri.
//
// Fakta situs (dicek 12 Des 2026):
//   - daftar terbaru ada di beranda: .flexbox3-item .title a
//   - katalog lengkap: /series/page/N/ memakai .flexbox2-item
//   - pencarian: /?s=kata (hasil juga memakai .flexbox2-item)
//   - halaman seri: /series/<slug>/ ; judul .series-titlex h2
//   - daftar bab: .series-chapterlists .flexch-infoz a (tautan absolut)
//   - isi bab: #content p
//
// Catatan: situs mengumumkan pindah ke indowebnovel.com. Tautan bab dipakai
// apa adanya dari halaman, jadi kalau nanti .id mengalihkan ke .com plugin
// tetap mengikuti. BASE hanya dipakai untuk beranda, katalog, dan pencarian.

const BASE = "https://indowebnovel.id";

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

const ENTITAS = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
};

// Situs menulis tanda pisah sebagai &#8211; di judul bab, jadi entitas
// diurai sendiri agar nama bab rapi walau mesin HTML app tidak mengurainya.
function dekode(nilai) {
  return String(nilai == null ? "" : nilai).replace(
    /&(#x?[0-9a-f]+|[a-z]+);/gi,
    function (utuh, isi) {
      if (isi.charAt(0) === "#") {
        const kode =
          isi.charAt(1).toLowerCase() === "x"
            ? parseInt(isi.slice(2), 16)
            : parseInt(isi.slice(1), 10);
        return isNaN(kode) ? utuh : String.fromCodePoint(kode);
      }
      const ganti = ENTITAS[isi.toLowerCase()];
      return ganti == null ? utuh : ganti;
    }
  );
}

function rapikan(nilai) {
  return dekode(nilai)
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function mutlak(url) {
  const nilai = rapikan(url);
  if (!nilai || nilai.charAt(0) === "#") return null;
  if (/^(data|javascript|mailto):/i.test(nilai)) return null;
  if (nilai.indexOf("//") === 0) return "https:" + nilai;
  if (/^https?:\/\//i.test(nilai)) return nilai;
  if (nilai.charAt(0) === "/") return BASE + nilai;
  return BASE + "/" + nilai;
}

function sampul(html, selector) {
  const kandidat = [
    ...atribut(html, selector, "data-src"),
    ...atribut(html, selector, "src")
  ];
  for (const url of kandidat) {
    const bersih = mutlak(url);
    if (bersih && !/placeholder|blank|loading\.gif/i.test(bersih)) return bersih;
  }
  return null;
}

// Kartu katalog (.flexbox2-item) dan kartu beranda (.flexbox3-item) punya
// bentuk berbeda, jadi diurai terpisah lalu digabung.
function kartuKatalog(html) {
  const judul = teks(html, ".flexbox2-content a");
  const tautan = atribut(html, ".flexbox2-content a", "href");
  const judulAtribut = atribut(html, ".flexbox2-content a", "title");
  const gambar = atribut(html, ".flexbox2-content img", "src");
  const hasil = [];
  const sudah = new Set();
  for (let i = 0; i < tautan.length; i++) {
    const url = mutlak(tautan[i]);
    // Halaman katalog juga memuat tautan genre di dalam .flexbox2-content;
    // hanya tautan /series/ yang dihitung sebagai judul.
    if (!url || url.indexOf("/series/") < 0 || sudah.has(url)) continue;
    sudah.add(url);
    hasil.push({
      url,
      title: rapikan(judulAtribut[i]) || judul[i] || url.split("/").filter(Boolean).pop(),
      coverUrl: mutlak(gambar[i])
    });
  }
  return hasil;
}

function kartuBeranda(html) {
  const tautan = atribut(html, ".flexbox3-item .title a", "href");
  const judul = teks(html, ".flexbox3-item .title a");
  const gambar = atribut(html, ".flexbox3-item img", "src");
  const hasil = [];
  const sudah = new Set();
  for (let i = 0; i < tautan.length; i++) {
    const url = mutlak(tautan[i]);
    if (!url || sudah.has(url)) continue;
    sudah.add(url);
    hasil.push({ url, title: judul[i] || "", coverUrl: mutlak(gambar[i]) });
  }
  return hasil;
}

function nomorBab(label) {
  const cocok = String(label).match(/(?:chapter|chap|bab)\s*[.:#-]*\s*([0-9]+(?:\.[0-9]+)?)/i);
  if (cocok) return parseFloat(cocok[1]);
  const angka = String(label).match(/([0-9]+(?:\.[0-9]+)?)/);
  return angka ? parseFloat(angka[1]) : null;
}

// "Shadow Slave – Chapter 3068 Tainted Jade Bahasa Indonesia"
//   -> "Chapter 3068 Tainted Jade"
function namaBab(label, judulSeri) {
  let hasil = rapikan(label);
  // Teks tautan ikut memuat tanggal ("... Bahasa Indonesia July 18, 2025"),
  // jadi dipotong tepat sebelum penanda bahasa.
  const penanda = hasil.toLowerCase().indexOf("bahasa indonesia");
  if (penanda > 0) hasil = rapikan(hasil.slice(0, penanda));
  hasil = hasil.replace(/[\s,–—-]+$/, "");
  if (judulSeri && hasil.toLowerCase().indexOf(judulSeri.toLowerCase()) === 0) {
    hasil = rapikan(hasil.slice(judulSeri.length).replace(/^[\s–—-]+/, ""));
  }
  return hasil || rapikan(label);
}

// Baris info di halaman seri: <li><b>Author</b><span>Nama</span></li>
function infoSeri(html, label) {
  const baris = teks(html, ".series-infolist li");
  for (const isi of baris) {
    if (isi.toLowerCase().indexOf(label.toLowerCase()) === 0) {
      return rapikan(isi.slice(label.length).replace(/^[:\s]+/, "")) || null;
    }
  }
  return null;
}

const KouhiPlugin = {
  popular(page) {
    const p = page > 0 ? page : 1;
    const url = p === 1 ? BASE + "/series/" : BASE + "/series/page/" + p + "/";
    let hasil = kartuKatalog(ambil(url));
    if (!hasil.length) hasil = kartuBeranda(ambil(BASE + "/"));
    return hasil.slice(0, 60);
  },

  latest(page) {
    const p = page > 0 ? page : 1;
    const url = p === 1 ? BASE + "/" : BASE + "/page/" + p + "/";
    return kartuBeranda(ambil(url)).slice(0, 60);
  },

  search(query, page) {
    const kata = rapikan(query);
    const p = page > 0 ? page : 1;
    if (!kata) return this.popular(p);
    const dasar = BASE + "/?s=" + encodeURIComponent(kata);
    const url = p === 1 ? dasar : BASE + "/page/" + p + "/?s=" + encodeURIComponent(kata);
    let hasil = kartuKatalog(ambil(url));
    if (!hasil.length && p === 1) hasil = kartuKatalog(ambil(dasar));
    return hasil.slice(0, 60);
  },

  detail(seriesUrl) {
    // Halaman seri selalu /series/<slug>/; halaman lain bisa 200 juga.
    if (String(seriesUrl || "").indexOf("/series/") < 0) return null;
    const html = ambil(seriesUrl);
    if (!html) return null;
    const judul =
      teks(html, ".series-titlex h2")[0] ||
      teks(html, ".series-title h2")[0] ||
      teks(html, "h1")[0] ||
      null;
    const ringkasan = teks(html, ".series-synops p").filter(function (p) {
      return p.length > 15;
    });
    const jenis = teks(html, ".series-infoz .type")[0] || null;
    const status = teks(html, ".series-infoz .status")[0] || null;
    return {
      title: judul,
      author: infoSeri(html, "Author"),
      artist: infoSeri(html, "Artist"),
      synopsis: ringkasan.length ? ringkasan.join("\n\n") : null,
      genres: teks(html, ".series-genres a").slice(0, 20),
      status: status ? (jenis ? jenis + " · " + status : status) : jenis,
      coverUrl: sampul(html, ".series-thumb img") || sampul(html, ".series-cover img")
    };
  },

  chapters(seriesUrl) {
    const html = ambil(seriesUrl);
    if (!html) return [];
    const judulSeri =
      teks(html, ".series-titlex h2")[0] || teks(html, ".series-title h2")[0] || "";
    const tautan = atribut(html, ".series-chapterlists a", "href");
    const label = teks(html, ".series-chapterlists a");
    const hasil = [];
    const sudah = new Set();
    for (let i = 0; i < tautan.length; i++) {
      const url = mutlak(tautan[i]);
      if (!url || sudah.has(url)) continue;
      sudah.add(url);
      const nama = namaBab(label[i] || "", judulSeri);
      hasil.push({ url, name: nama.slice(0, 160), number: nomorBab(nama) });
    }
    return hasil;
  },

  content(chapterUrl) {
    const html = ambil(chapterUrl);
    if (!html) throw new Error("Halaman bab tidak bisa dibuka");
    let paragraf = teks(html, "#content p").filter(function (p) {
      return p.length > 0;
    });
    if (!paragraf.length) paragraf = teks(html, ".entry-content p");
    if (!paragraf.length) paragraf = teks(html, "#content");
    const gabung = paragraf.join(" ");
    if (gabung.length < 80) throw new Error("Isi bab kosong atau terlalu pendek");
    return {
      type: "TEXT",
      html: paragraf
        .map(function (p) {
          return "<p>" + p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</p>";
        })
        .join("\n")
    };
  }
};

if (typeof module !== "undefined" && module.exports) module.exports = KouhiPlugin;
