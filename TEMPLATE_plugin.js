const BASE = "https://example.com";

const KouhiPlugin = {
  search(query, page) {
    const html = kouhi.http.get(`${BASE}/search?q=${encodeURIComponent(query)}&page=${page}`);
    const titles = kouhi.html.selectText(html, ".series-card .title");
    const urls = kouhi.html.selectAttr(html, ".series-card a", "href");
    const covers = kouhi.html.selectAttr(html, ".series-card img", "src");

    return titles.map((title, i) => ({
      url: urls[i],
      title: title,
      coverUrl: covers[i] || null
    }));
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
    return { type: "IMAGES", urls: urls };
  }
};
