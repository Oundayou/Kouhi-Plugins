const BASE = "https://www.webtoons.com";
const LANG_PATH = "en";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, ".detail_header .subj, h1.subj") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".detail_header .author, .author") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".detail_body .summary, .summary") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".detail_header .genre a, .genre a"),
        status: (kouhi.html.selectText(html, ".detail_header .day_info, .day_info") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".detail_header .thmb img, .thmb img", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/${LANG_PATH}/originals`);
    const titles = kouhi.html.selectText(html, ".daily_card .subj, .card_lst .subj");
    const hrefs = kouhi.html.selectAttr(html, ".daily_card a.daily_card_item, .card_lst a", "href");
    const covers = kouhi.html.selectAttr(html, ".daily_card img, .card_lst img", "src");
    return titles.slice(0, 24).map((title, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  latest(page) { return this.popular(page); },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/${LANG_PATH}/search?keyword=${q}`);
    const titles = kouhi.html.selectText(html, ".card_lst .subj");
    const hrefs = kouhi.html.selectAttr(html, ".card_lst a", "href");
    const covers = kouhi.html.selectAttr(html, ".card_lst img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, "#_listUl li .subj span");
    const hrefs = kouhi.html.selectAttr(html, "#_listUl li a", "href");
    return names.map((name, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      name,
      number: names.length - i
    })).reverse();
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl, { Referer: BASE + "/" });
    const urls = kouhi.html.selectAttr(html, "#_imageList img._images", "data-url");
    return { type: "IMAGES", urls };
  }
};
