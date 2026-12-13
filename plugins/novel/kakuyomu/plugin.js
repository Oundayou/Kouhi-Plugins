const BASE = "https://kakuyomu.jp";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, "h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, "a[href^='/users/']") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, "#introduction") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".widget-workTagList a, .widget-workTagList span"),
        status: (kouhi.html.selectText(html, ".widget-workStatus") || [])[0] || null,
        coverUrl: null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    return this.dariDaftar(`${BASE}/rankings/all/weekly`, 25);
  },

  // Kartu karya memakai kelas ber-hash yang berganti tiap rilis; yang stabil
  // hanya tautan /works/<id>. Ambil semua tautan di dalam judul, saring itu.
  dariDaftar(url, batas) {
    const html = kouhi.http.get(url);
    const teks = kouhi.html.selectText(html, "a[href]");
    const hrefs = kouhi.html.selectAttr(html, "a[href]", "href");
    const out = [];
    const dilihat = {};
    for (let i = 0; i < hrefs.length; i++) {
      const href = String(hrefs[i] || "");
      if (!/^\/works\/\d+$/.test(href)) continue;
      if (dilihat[href]) continue;
      dilihat[href] = true;
      out.push({
        url: `${BASE}${href}`,
        title: String(teks[i] || "").trim() || href,
        coverUrl: null
      });
      if (batas && out.length >= batas) break;
    }
    return out;
  },
  latest(page) { return this.popular(page); },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    return this.dariDaftar(`${BASE}/search?q=${q}&page=${page}`, 0);
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const teks = kouhi.html.selectText(html, "a[href]");
    const hrefs = kouhi.html.selectAttr(html, "a[href]", "href");
    const out = [];
    const dilihat = {};
    for (let i = 0; i < hrefs.length; i++) {
      const href = String(hrefs[i] || "");
      if (!/^\/works\/\d+\/episodes\/\d+$/.test(href)) continue;
      if (dilihat[href]) continue;
      dilihat[href] = true;
      const name = String(teks[i] || "")
        .replace(/\d{4}年\d{1,2}月\d{1,2}日公開$/, "")
        .trim() || `Bab ${out.length + 1}`;
      out.push({ url: `${BASE}${href}`, name, number: out.length + 1 });
    }
    return out;
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, ".widget-episodeBody p");
    return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
