const BASE = "https://xkcd.com";

const KouhiPlugin = {
  search(query, page) {
    const latest = JSON.parse(kouhi.http.get(`${BASE}/info.0.json`));
    const items = [
      {
        url: `${BASE}/archive`,
        title: `XKCD Archive (Terbaru #${latest.num}: ${latest.title})`,
        coverUrl: latest.img || null
      }
    ];
    if (!query || query.trim() === "") return items;
    const q = query.trim();
    if (/^\d+$/.test(q)) {
      const item = JSON.parse(kouhi.http.get(`${BASE}/${q}/info.0.json`));
      return [{
        url: `${BASE}/${item.num}`,
        title: `XKCD #${item.num}: ${item.title}`,
        coverUrl: item.img || null
      }];
    }
    return items.filter(it => it.title.toLowerCase().includes(q.toLowerCase()));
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
