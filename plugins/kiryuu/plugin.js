const BASE = "https://kiryuu.id";

const KouhiPlugin = {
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
