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
    const html = kouhi.http.get(`${BASE}/rankings/all/weekly`);
    const titles = kouhi.html.selectText(html, "h3.widget-workCard-title a");
    const hrefs = kouhi.html.selectAttr(html, "h3.widget-workCard-title a", "href");
    return titles.slice(0, 25).map((title, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      title,
      coverUrl: null
    }));
  },
  latest(page) { return this.popular(page); },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/search?q=${q}&page=${page}`);
    const titles = kouhi.html.selectText(html, "h3 a[href^='/works/']");
    const hrefs = kouhi.html.selectAttr(html, "h3 a[href^='/works/']", "href");
    return titles.map((title, i) => ({
      url: `${BASE}${hrefs[i]}`,
      title,
      coverUrl: null
    }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, "a.widget-toc-episode-episodeTitle");
    const hrefs = kouhi.html.selectAttr(html, "a.widget-toc-episode-episodeTitle", "href");
    return names.map((name, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      name,
      number: i + 1
    }));
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, ".widget-episodeBody p");
    return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
