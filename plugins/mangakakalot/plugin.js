const BASE = "https://mangakakalot.com";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, ".story-info-right h1, h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".story-info-right .table-value a") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, "#panel-story-info-description") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".table-value a[href*='genre']"),
        status: (kouhi.html.selectText(html, ".story-info-right .table-value") || [])[2] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".story-info-left .info-image img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/manga_list?type=topview&category=all&state=all&page=${page}`);
    const titles = kouhi.html.selectText(html, ".list-truyen-item-wrap h3 a");
    const hrefs = kouhi.html.selectAttr(html, ".list-truyen-item-wrap h3 a", "href");
    const covers = kouhi.html.selectAttr(html, ".list-truyen-item-wrap img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  latest(page) {
    const html = kouhi.http.get(`${BASE}/manga_list?type=latest&category=all&state=all&page=${page}`);
    const titles = kouhi.html.selectText(html, ".list-truyen-item-wrap h3 a");
    const hrefs = kouhi.html.selectAttr(html, ".list-truyen-item-wrap h3 a", "href");
    const covers = kouhi.html.selectAttr(html, ".list-truyen-item-wrap img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  search(query, page) {
    const q = (query || "").trim().replace(/\s+/g, "_");
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/search/story/${encodeURIComponent(q)}?page=${page}`);
    const titles = kouhi.html.selectText(html, ".story_item h3.story_name a");
    const hrefs = kouhi.html.selectAttr(html, ".story_item h3.story_name a", "href");
    const covers = kouhi.html.selectAttr(html, ".story_item img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".chapter-list .row a, .row-content-chapter a");
    const hrefs = kouhi.html.selectAttr(html, ".chapter-list .row a, .row-content-chapter a", "href");
    return names.map((name, i) => ({ url: hrefs[i], name, number: names.length - i })).reverse();
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl, { Referer: BASE + "/" });
    const urls = kouhi.html.selectAttr(html, ".container-chapter-reader img", "src");
    return { type: "IMAGES", urls };
  }
};
