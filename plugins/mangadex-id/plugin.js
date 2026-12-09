const API = "https://api.mangadex.org";
const LANG = "id";

function mapManga(m) {
  const attr = m.attributes || {};
  const titles = attr.title || {};
  const title = titles.id || titles.en || titles["ja-ro"] || Object.values(titles)[0] || "Tanpa Judul";
  const coverRel = (m.relationships || []).find(r => r.type === "cover_art");
  const file = coverRel && coverRel.attributes ? coverRel.attributes.fileName : null;
  const coverUrl = file ? `https://uploads.mangadex.org/covers/${m.id}/${file}.256.jpg` : null;
  return { url: m.id, title, coverUrl };
}

const KouhiPlugin = {
  popular(page) {
    const offset = (page - 1) * 20;
    const url = `${API}/manga?limit=20&offset=${offset}&includes[]=cover_art&availableTranslatedLanguage[]=${LANG}&order[followedCount]=desc`;
    const data = JSON.parse(kouhi.http.get(url));
    return (data.data || []).map(mapManga);
  },
  latest(page) {
    const offset = (page - 1) * 20;
    const url = `${API}/manga?limit=20&offset=${offset}&includes[]=cover_art&availableTranslatedLanguage[]=${LANG}&order[latestUploadedChapter]=desc`;
    const data = JSON.parse(kouhi.http.get(url));
    return (data.data || []).map(mapManga);
  },
  search(query, page) {
    const offset = (page - 1) * 20;
    const q = encodeURIComponent((query || "").trim());
    const url = `${API}/manga?limit=20&offset=${offset}&includes[]=cover_art&availableTranslatedLanguage[]=${LANG}` + (q ? `&title=${q}` : "&order[followedCount]=desc");
    const data = JSON.parse(kouhi.http.get(url));
    return (data.data || []).map(mapManga);
  },
  chapters(seriesId) {
    const url = `${API}/manga/${seriesId}/feed?limit=100&translatedLanguage[]=${LANG}&order[chapter]=asc`;
    const data = JSON.parse(kouhi.http.get(url));
    return (data.data || []).map((ch, idx) => {
      const a = ch.attributes || {};
      const chNum = parseFloat(a.chapter) || (idx + 1);
      const label = a.chapter ? `Ch. ${a.chapter}${a.title ? " · " + a.title : ""}` : (a.title || `Chapter ${idx + 1}`);
      return { url: ch.id, name: label, number: chNum };
    });
  },
  content(chapterId) {
    const data = JSON.parse(kouhi.http.get(`${API}/at-home/server/${chapterId}`));
    const base = data.baseUrl;
    const hash = data.chapter.hash;
    const files = data.chapter.dataSaver && data.chapter.dataSaver.length ? data.chapter.dataSaver : data.chapter.data;
    const folder = data.chapter.dataSaver && data.chapter.dataSaver.length ? "data-saver" : "data";
    return {
      type: "IMAGES",
      urls: files.map(f => `${base}/${folder}/${hash}/${f}`)
    };
  }
};
