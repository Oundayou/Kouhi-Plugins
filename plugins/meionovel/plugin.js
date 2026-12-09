const BASE = "https://meionovel.id";

const KouhiPlugin = {
  popular(page) {
    const html = kouhi.http.get(`${BASE}/novel/page/${page}/?m_orderby=views`);
    const titles = kouhi.html.selectText(html, ".post-title h3 a");
    const hrefs = kouhi.html.selectAttr(html, ".post-title h3 a", "href");
    const covers = kouhi.html.selectAttr(html, ".item-thumb img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  latest(page) {
    const html = kouhi.http.get(`${BASE}/novel/page/${page}/?m_orderby=latest`);
    const titles = kouhi.html.selectText(html, ".post-title h3 a");
    const hrefs = kouhi.html.selectAttr(html, ".post-title h3 a", "href");
    const covers = kouhi.html.selectAttr(html, ".item-thumb img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/page/${page}/?s=${q}&post_type=wp-manga`);
    const titles = kouhi.html.selectText(html, ".post-title h3 a, .post-title h4 a");
    const hrefs = kouhi.html.selectAttr(html, ".post-title h3 a, .post-title h4 a", "href");
    const covers = kouhi.html.selectAttr(html, ".tab-thumb img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".wp-manga-chapter a");
    const hrefs = kouhi.html.selectAttr(html, ".wp-manga-chapter a", "href");
    return names.map((name, i) => ({ url: hrefs[i], name, number: names.length - i })).reverse();
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, ".reading-content p");
    return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
