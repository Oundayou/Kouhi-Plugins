const BASE = "https://archiveofourown.org";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, ".work .title") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".work .byline a") || []).join(", ") || null,
        synopsis: (kouhi.html.selectText(html, ".work .summary .userstuff") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".work .tags .tag").slice(0, 12),
        status: (kouhi.html.selectText(html, ".work .stats .status") || [])[0] || null,
        coverUrl: null
      };
    } catch (e) { return null; }
  },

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
