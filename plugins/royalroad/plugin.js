const BASE = "https://www.royalroad.com";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, "h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, "h4 a[href^='/profile/'], .author a") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".description .hidden-content, .description") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".tags a, .fiction-tag"),
        status: (kouhi.html.selectText(html, ".label") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".cover-art img, .thumbnail img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/fictions/best-rated?page=${page}`);
    const titles = kouhi.html.selectText(html, ".fiction-list-item h2.fiction-title a");
    const hrefs = kouhi.html.selectAttr(html, ".fiction-list-item h2.fiction-title a", "href");
    const covers = kouhi.html.selectAttr(html, ".fiction-list-item img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  latest(page) {
    const html = kouhi.http.get(`${BASE}/fictions/latest-updates?page=${page}`);
    const titles = kouhi.html.selectText(html, ".fiction-list-item h2.fiction-title a");
    const hrefs = kouhi.html.selectAttr(html, ".fiction-list-item h2.fiction-title a", "href");
    const covers = kouhi.html.selectAttr(html, ".fiction-list-item img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/fictions/search?title=${q}&page=${page}`);
    const titles = kouhi.html.selectText(html, ".fiction-list-item h2.fiction-title a");
    const hrefs = kouhi.html.selectAttr(html, ".fiction-list-item h2.fiction-title a", "href");
    const covers = kouhi.html.selectAttr(html, ".fiction-list-item img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, "#chapters tbody tr td:first-child a");
    const hrefs = kouhi.html.selectAttr(html, "#chapters tbody tr td:first-child a", "href");
    return names.map((name, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      name,
      number: i + 1
    }));
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, ".chapter-inner p");
    return {
      type: "TEXT",
      html: paras.map(p => `<p>${p}</p>`).join("\n")
    };
  }
};
