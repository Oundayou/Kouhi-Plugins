const BASE = "https://www.scribblehub.com";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, ".fic_title") || [])[0] || (kouhi.html.selectText(html, "h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".auth_name_fic") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".wi_fic_desc") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".wi_fic_genre a, .wi_fic_genre span"),
        status: (kouhi.html.selectText(html, ".wi_status") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".fic_image img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/series-ranking/?sort=1&order=1&pg=${page}`);
    const titles = kouhi.html.selectText(html, ".search_main_box .search_title a");
    const hrefs = kouhi.html.selectAttr(html, ".search_main_box .search_title a", "href");
    const covers = kouhi.html.selectAttr(html, ".search_main_box .search_img img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  latest(page) {
    const html = kouhi.http.get(`${BASE}/latest-series/?pg=${page}`);
    const titles = kouhi.html.selectText(html, ".search_main_box .search_title a");
    const hrefs = kouhi.html.selectAttr(html, ".search_main_box .search_title a", "href");
    const covers = kouhi.html.selectAttr(html, ".search_main_box .search_img img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/?s=${q}&post_type=seriesplans&paged=${page}`);
    const titles = kouhi.html.selectText(html, ".search_main_box .search_title a");
    const hrefs = kouhi.html.selectAttr(html, ".search_main_box .search_title a", "href");
    const covers = kouhi.html.selectAttr(html, ".search_main_box .search_img img", "src");
    return titles.map((title, i) => ({ url: hrefs[i], title, coverUrl: covers[i] || null }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".toc_ol li a");
    const hrefs = kouhi.html.selectAttr(html, ".toc_ol li a", "href");
    return names.map((name, i) => ({ url: hrefs[i], name, number: i + 1 }));
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, "#chp_raw p");
    return { type: "TEXT", html: paras.map(p => `<p>${p}</p>`).join("\n") };
  }
};
