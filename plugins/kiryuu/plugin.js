const BASE = "https://kiryuu.id";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, ".post-title h1, h1.entry-title, h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".author-content a, .author-content") || [])[0] || null,
        artist: (kouhi.html.selectText(html, ".artist-content a, .artist-content") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".description-summary p, .summary__content p, .description-summary") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".genres-content a"),
        status: (kouhi.html.selectText(html, ".post-status .summary-content, .post-content_item .summary-content") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".summary_image img, .summary_image a img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/manga/?page=${page}&order=popular`);
    const titles = kouhi.html.selectText(html, ".bsx .tt");
    const hrefs = kouhi.html.selectAttr(html, ".bsx a", "href");
    const covers = kouhi.html.selectAttr(html, ".bsx img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  latest(page) {
    const html = kouhi.http.get(`${BASE}/manga/?page=${page}&order=update`);
    const titles = kouhi.html.selectText(html, ".bsx .tt");
    const hrefs = kouhi.html.selectAttr(html, ".bsx a", "href");
    const covers = kouhi.html.selectAttr(html, ".bsx img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/page/${page}/?s=${q}`);
    const titles = kouhi.html.selectText(html, ".bsx .tt");
    const hrefs = kouhi.html.selectAttr(html, ".bsx a", "href");
    const covers = kouhi.html.selectAttr(html, ".bsx img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, "#chapterlist li .chapternum");
    const hrefs = kouhi.html.selectAttr(html, "#chapterlist li a", "href");
    return names.map((name, i) => ({ url: hrefs[i], name, number: names.length - i })).reverse();
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const urls = kouhi.html.selectAttr(html, "#readerarea img", "src");
    return { type: "IMAGES", urls };
  }
};
