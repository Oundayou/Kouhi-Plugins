const API = "https://api.syosetu.com/novelapi/api/";
const BASE = "https://ncode.syosetu.com";

const KouhiPlugin = {
  detail(seriesUrl) {
    try {
      const ncode = (seriesUrl.match(/syosetu\.com\/([a-z0-9]+)/i) || [])[1];
      if (!ncode) return null;
      const arr = JSON.parse(kouhi.http.get(`${API}?out=json&ncode=${ncode}`));
      const it = arr && arr[1];
      if (!it) return null;
      const genreMap = { 1: "Roman", 2: "Fantasi", 3: "Sastra", 4: "SF", 5: "Horor", 6: "Lainnya" };
      return {
        title: it.title || null,
        author: it.writer || null,
        synopsis: it.story || null,
        genres: genreMap[it.genre] ? [genreMap[it.genre]] : [],
        status: it.end === 1 ? "Tamat" : "Berjalan",
        coverUrl: null
      };
    } catch (e) { return null; }
  },

  popular(page) {
    const st = (page - 1) * 20 + 1;
    const raw = kouhi.http.get(`${API}?out=json&lim=20&st=${st}&order=hyoka`);
    const arr = JSON.parse(raw).slice(1);
    return arr.map(it => ({
      url: `${BASE}/${it.ncode.toLowerCase()}/`,
      title: it.title,
      coverUrl: null
    }));
  },
  latest(page) {
    const st = (page - 1) * 20 + 1;
    const raw = kouhi.http.get(`${API}?out=json&lim=20&st=${st}&order=new`);
    const arr = JSON.parse(raw).slice(1);
    return arr.map(it => ({
      url: `${BASE}/${it.ncode.toLowerCase()}/`,
      title: it.title,
      coverUrl: null
    }));
  },
  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    const st = (page - 1) * 20 + 1;
    const raw = kouhi.http.get(`${API}?out=json&lim=20&st=${st}&word=${q}`);
    const arr = JSON.parse(raw).slice(1);
    return arr.map(it => ({
      url: `${BASE}/${it.ncode.toLowerCase()}/`,
      title: it.title,
      coverUrl: null
    }));
  },
  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".p-eplist__subtitle, .subtitle a");
    const hrefs = kouhi.html.selectAttr(html, ".p-eplist__subtitle, .subtitle a", "href");
    if (names.length === 0) {
      return [{ url: seriesUrl, name: "Cerita Utama", number: 1 }];
    }
    return names.map((name, i) => ({
      url: hrefs[i].startsWith("http") ? hrefs[i] : `${BASE}${hrefs[i]}`,
      name,
      number: i + 1
    }));
  },
  content(chapterUrl) {
    const html = kouhi.http.get(chapterUrl);
    const paras = kouhi.html.selectText(html, "#novel_honbun p, .p-novel__text p");
    return {
      type: "TEXT",
      html: paras.map(p => `<p>${p}</p>`).join("\n")
    };
  }
};
