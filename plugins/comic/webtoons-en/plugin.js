const BASE = "https://www.webtoons.com";
const LANG_PATH = "en";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const html = kouhi.http.get(seriesUrl);
      // Halaman /list memakai h1.subj untuk judul seri; rekomendasi di bawahnya
      // juga memakai p.subj, jadi h1 didahulukan.
      const judul = (kouhi.html.selectText(html, "h1.subj") || [])[0]
        || (kouhi.html.selectText(html, ".detail_header .subj") || [])[0]
        || ((kouhi.html.selectText(html, "title") || [])[0] || "").split(" | ")[0]
        || null;
      // Shell ponsel tidak punya blok sampul; og:image masih ada. Nilai
      // diperiksa supaya og:url atau teks kosong tidak dipakai sebagai sampul.
      const calonSampul = (kouhi.html.selectAttr(html, ".detail_header .thmb img, .image_wrap img", "src") || [])
        .concat(kouhi.html.selectAttr(html, 'meta[property="og:image"]', "content") || [])
        .filter((v) => /^https?:/i.test(String(v || "")) && /\.(jpe?g|png|webp|gif)/i.test(String(v)));
      const sampul = calonSampul.length ? calonSampul[0] : null;
      return {
        title: judul,
        author: (kouhi.html.selectText(html, ".detail_header .author, .author") || [])[0] || null,
        synopsis: (kouhi.html.selectText(html, ".detail_body .summary, .summary") || [])[0] || null,
        genres: kouhi.html.selectText(html, ".detail_header .genre a, .detail_body .genre a, .genre a"),
        status: (kouhi.html.selectText(html, ".detail_header .day_info, .day_info") || [])[0] || null,
        coverUrl: sampul
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const html = kouhi.http.get(`${BASE}/${LANG_PATH}/originals`);
    // Markup 2026 punya dua wajah: UA desktop/curl -> a.link._originals_title_a,
    // UA ponsel -> a.link._titleItem (tautan ke m.webtoons.com). Judul dan
    // sampul sama di keduanya, jadi cukup anchor-nya yang dicari dua-duanya.
    const hrefs = kouhi.html.selectAttr(html, "ul.webtoon_list a.link._originals_title_a, ul.webtoon_list a.link._titleItem", "href");
    const titles = kouhi.html.selectText(html, "ul.webtoon_list .info_text strong.title");
    const covers = kouhi.html.selectAttr(html, "ul.webtoon_list .image_wrap img", "src");
    return hrefs.slice(0, 24).map((href, i) => ({
      url: href && href.startsWith("http") ? href : `${BASE}${href || ""}`,
      title: titles[i] || null,
      coverUrl: covers[i] || null
    })).filter((x) => !!x.title);
  },
  latest(page) { return this.popular(page); },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const html = kouhi.http.get(`${BASE}/${LANG_PATH}/search?keyword=${q}`);
    // Hasil pencarian memakai a.link._card_item, bukan ul.webtoon_list.
    const hrefs = kouhi.html.selectAttr(html, "a.link._card_item, a.link._titleItem", "href");
    const titles = kouhi.html.selectText(html, "a.link._card_item .info_text strong.title, a.link._titleItem .info_text strong.title, .info_text strong.title");
    const covers = kouhi.html.selectAttr(html, "a.link._card_item .image_wrap img, a.link._titleItem .image_wrap img", "src");
    return hrefs.map((href, i) => ({
      url: href && href.startsWith("http") ? href : `${BASE}${href || ""}`,
      title: titles[i] || null,
      coverUrl: covers[i] || null
    })).filter((x) => !!x.title);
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
