const BASE = "https://komiku.id";
const API = "https://api.komiku.id";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      return {
        title: (kouhi.html.selectText(html, "h1") || [])[0] || null,
        author: (kouhi.html.selectText(html, ".author, .creator") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".desc, .sinopsis, p.desc") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".genre a, .genre li a"),
        status: (kouhi.html.selectText(html, ".status, .info .status") || [])[0] || null,
        coverUrl: (kouhi.html.selectAttr(html, ".judul img, .thumb img, img.lazy", "src") || [])[0] || null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${API}/manga/page/${page}/?orderby=meta_value_num`);
    const titles = kouhi.html.selectText(html, ".bge .kan h3");
    const hrefs = kouhi.html.selectAttr(html, ".bge .kan a", "href");
    const covers = kouhi.html.selectAttr(html, ".bge .bgei img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  latest(page) {
    const html = kouhi.http.get(`${API}/manga/page/${page}/`);
    const titles = kouhi.html.selectText(html, ".bge .kan h3");
    const hrefs = kouhi.html.selectAttr(html, ".bge .kan a", "href");
    const covers = kouhi.html.selectAttr(html, ".bge .bgei img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${API}/?post_type=manga&s=${q}`);
    const titles = kouhi.html.selectText(html, ".bge .kan h3");
    const hrefs = kouhi.html.selectAttr(html, ".bge .kan a", "href");
    const covers = kouhi.html.selectAttr(html, ".bge .bgei img", "src");
    return titles.map((title, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      title,
      coverUrl: covers[i] || null
    }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, "#Daftar_Chapter td.judulseries a");
    const hrefs = kouhi.html.selectAttr(html, "#Daftar_Chapter td.judulseries a", "href");
    return names.map((name, i) => ({
      url: hrefs[i] && hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i] || ""}`,
      name,
      number: names.length - i
    })).reverse();
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const urls = kouhi.html.selectAttr(html, "#Baca_Komik img", "src");
    return { type: "IMAGES", urls };
  }
};
