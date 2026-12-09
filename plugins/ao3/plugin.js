const BASE = "https://archiveofourown.org";

const KouhiPlugin = {
  popular(page) {
    const html = kouhi.http.get(`${BASE}/works/search?work_search[sort_column]=kudos_count&page=${page}`);
    const titles = kouhi.html.selectText(html, "li.work h4.heading a:first-child");
    const hrefs = kouhi.html.selectAttr(html, "li.work h4.heading a:first-child", "href");
    return titles.map((title, i) => ({
      url: `${BASE}${hrefs[i]}?view_adult=true`,
      title,
      coverUrl: null
    }));
  },
  latest(page) { return this.popular(page); },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/works/search?work_search[query]=${q}&page=${page}`);
    const titles = kouhi.html.selectText(html, "li.work h4.heading a:first-child");
    const hrefs = kouhi.html.selectAttr(html, "li.work h4.heading a:first-child", "href");
    return titles.map((title, i) => ({
      url: `${BASE}${hrefs[i]}?view_adult=true`,
      title,
      coverUrl: null
    }));
  },
  chapters(seriesUrl) {
    return [{ url: seriesUrl, name: "Full Work", number: 1 }];
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, "#chapters .userstuff p");
    return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
