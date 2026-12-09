const BASE = "https://example.com";

const KouhiPlugin = {
  popular(page) {
    const html = kouhi.http.get(`${BASE}/popular?page=${page}`);
    const titles = kouhi.html.selectText(html, ".series-card .title");
    const urls = kouhi.html.selectAttr(html, ".series-card a", "href");
    const covers = kouhi.html.selectAttr(html, ".series-card img", "src");
    return titles.map((title, i) => ({
      url: urls[i] && urls[i].startsWith("http") ? urls[i] : `${BASE}${urls[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },

  latest(page) {
    const html = kouhi.http.get(`${BASE}/latest?page=${page}`);
    const titles = kouhi.html.selectText(html, ".series-card .title");
    const urls = kouhi.html.selectAttr(html, ".series-card a", "href");
    const covers = kouhi.html.selectAttr(html, ".series-card img", "src");
    return titles.map((title, i) => ({
      url: urls[i] && urls[i].startsWith("http") ? urls[i] : `${BASE}${urls[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },

  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/search?q=${q}&page=${page}`);
    const titles = kouhi.html.selectText(html, ".series-card .title");
    const urls = kouhi.html.selectAttr(html, ".series-card a", "href");
    const covers = kouhi.html.selectAttr(html, ".series-card img", "src");
    return titles.map((title, i) => ({
      url: urls[i],
      title,
      coverUrl: covers[i] || null
    }));
  },

  // Opsional. Semua field boleh null; app memakai data lama untuk yang kosong.
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, "h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".author a") || [])[0] || null,
        artist: (kouhi.html.selectText(html, ".artist a") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".synopsis p") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".genres a"),
        status: (kouhi.html.selectText(html, ".status") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".cover img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".chapter-list a");
    const urls = kouhi.html.selectAttr(html, ".chapter-list a", "href");
    return names.map((name, i) => ({
      url: urls[i],
      name: name,
      number: i + 1
    }));
  },

  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const urls = kouhi.html.selectAttr(html, ".reader-pages img", "src");

    // Gambar dari CDN anti-hotlink: sertakan header yang dibutuhkan.
    return {
      type: "IMAGES",
      urls: urls,
      headers: { "Referer": BASE + "/" }
    };

    // Untuk novel:
    // const paras = kouhi.html.selectText(html, ".chapter-body p");
    // return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
