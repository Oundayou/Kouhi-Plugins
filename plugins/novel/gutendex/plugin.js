const API = "https://gutendex.com/books";

// API kadang menjawab kosong atau bukan JSON (permintaan gagal/terlalu cepat).
// Tanpa penjagaan ini, JSON.parse melempar dan seluruh tahap uji ikut gagal.
function ambilJson(url) {
  try {
    const teks = kouhi.http.get(url);
    if (!teks || !String(teks).trim()) return null;
    return JSON.parse(teks);
  } catch (e) {
    return null;
  }
}

const KouhiPlugin = {
  // Gutendex tidak punya halaman HTML; dua daftar ini memakai API-nya.
  daftar(urut, page) {
    const data = ambilJson(`${API}/?sort=${urut}&page=${page}`);
    if (!data) return [];
    return (data.results || []).slice(0, 20).map((book) => ({
      url: `${API}/${book.id}`,
      title: book.title,
      coverUrl: (book.formats || {})["image/jpeg"] || null
    }));
  },

  popular(page) {
    return this.daftar("popular", page);
  },

  latest(page) {
    return this.daftar("descending", page);
  },

  detail(seriesUrl) {
    try {
      const book = ambilJson(seriesUrl);
      if (!book) return null;
      const formats = book.formats || {};
      return {
        title: book.title || null,
        author: (book.authors || []).map(a => a.name).filter(x => x).join(", ") || null,
        synopsis: (book.summaries || []).join("\n\n") || null,
        genres: (book.subjects || []).slice(0, 8),
        status: "Lengkap",
        coverUrl: formats["image/jpeg"] || null
      };
    } catch (e) { return null; }
  },

  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    const url = q ? `${API}/?search=${q}&page=${page}` : `${API}/?page=${page}`;
    const data = ambilJson(url);
    if (!data) return [];
    const results = data.results || [];
    return results.slice(0, 20).map(book => {
      const formats = book.formats || {};
      const cover = formats["image/jpeg"] || null;
      return {
        url: `${API}/${book.id}`,
        title: book.title,
        coverUrl: cover
      };
    });
  },

  chapters(seriesUrl) {
    const book = ambilJson(seriesUrl);
    if (!book) return [];
    const formats = book.formats || {};
    const htmlUrl =
      formats["text/html; charset=utf-8"] ||
      formats["text/html"] ||
      formats["text/plain; charset=utf-8"] ||
      formats["text/plain"];
    if (!htmlUrl) return [];
    return [{
      url: htmlUrl,
      name: `Full Text · ${book.title}`,
      number: 1
    }];
  },

  content(chapterUrl) {
    const body = kouhi.http.get(chapterUrl);
    if (chapterUrl.includes(".txt") || !body.includes("<p")) {
      const paras = body
        .split(/\r?\n\r?\n/)
        .slice(0, 120)
        .map(p => `<p>${p.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
        .join("\n");
      return { type: "TEXT", html: paras };
    }
    return { type: "TEXT", html: body };
  }
};
