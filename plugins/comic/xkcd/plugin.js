const BASE = "https://xkcd.com";

// Arsip xkcd: daftar judul + nomor, dipakai untuk popular/latest/search.
function arsip() {
  const html = kouhi.http.get(`${BASE}/archive/`);
  const teks = kouhi.html.selectText(html, "#middleContainer a");
  const hrefs = kouhi.html.selectAttr(html, "#middleContainer a", "href");
  const out = [];
  for (let i = 0; i < hrefs.length; i++) {
    const m = String(hrefs[i] || "").match(/^\/(\d+)\/$/);
    if (!m) continue;
    out.push({ num: parseInt(m[1], 10), title: String(teks[i] || "").trim() });
  }
  return out;
}

const KouhiPlugin = {
  popular(page) {
    const latest = JSON.parse(kouhi.http.get(`${BASE}/info.0.json`));
    return [{
      url: `${BASE}/archive/`,
      title: `XKCD · ${latest.num} komik terbaru`,
      coverUrl: latest.img || null
    }];
  },

  latest(page) {
    return this.popular(page);
  },

  detail(seriesUrl) {
    try {
      const m = seriesUrl.match(/\/(\d+)$/);
      if (!m) {
        const latest = JSON.parse(kouhi.http.get(`${BASE}/info.0.json`));
        return {
          title: "XKCD",
          author: "Randall Munroe",
          artist: "Randall Munroe",
          synopsis: "Komik web mingguan karya Randall Munroe.",
          genres: ["Comedy", "Science"],
          status: "Berjalan",
          coverUrl: latest.img || null
        };
      }
      const item = JSON.parse(kouhi.http.get(`${BASE}/${m[1]}/info.0.json`));
      return {
        title: item.title || null,
        author: "Randall Munroe",
        artist: "Randall Munroe",
        synopsis: item.alt || null,
        genres: ["Comedy", "Science"],
        status: "Berjalan",
        coverUrl: item.img || null
      };
    } catch (e) { return null; }
  },

  search(query, page) {
    const q = (query || "").trim().toLowerCase();
    if (!q) return this.popular(page);
    const daftar = arsip();
    // Nomor langsung selalu bisa dibuka.
    if (/^\d+$/.test(q)) {
      const item = JSON.parse(kouhi.http.get(`${BASE}/${q}/info.0.json`));
      return [{
        url: `${BASE}/${item.num}`,
        title: `XKCD #${item.num}: ${item.title}`,
        coverUrl: item.img || null
      }];
    }
    return daftar
      .filter((it) => it.title.toLowerCase().includes(q))
      .slice(0, 20)
      .map((it) => ({
        url: `${BASE}/${it.num}`,
        title: `XKCD #${it.num}: ${it.title}`,
        coverUrl: null
      }));
  },

  chapters(seriesUrl) {
    if (/\/\d+$/.test(seriesUrl)) {
      const num = parseInt(seriesUrl.split("/").pop(), 10);
      const item = JSON.parse(kouhi.http.get(`${BASE}/${num}/info.0.json`));
      return [{
        url: `${BASE}/${item.num}/info.0.json`,
        name: `#${item.num} · ${item.title}`,
        number: item.num
      }];
    }
    const latest = JSON.parse(kouhi.http.get(`${BASE}/info.0.json`));
    const list = [];
    const start = latest.num;
    const end = Math.max(1, start - 19);
    for (let n = start; n >= end; n--) {
      list.push({
        url: `${BASE}/${n}/info.0.json`,
        name: `XKCD #${n}`,
        number: n
      });
    }
    return list;
  },

  content(chapterUrl) {
    const item = JSON.parse(kouhi.http.get(chapterUrl));
    return {
      type: "IMAGES",
      urls: [item.img]
    };
  }
};
