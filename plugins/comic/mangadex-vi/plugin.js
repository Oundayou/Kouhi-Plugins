const API = "https://api.mangadex.org";
const LANG = "vi";

function mapManga(m) {
  const attr = m.attributes || {};
  const titles = attr.title || {};
  const title = titles[LANG] || titles.en || titles["ja-ro"] || Object.values(titles)[0] || "Không có tiêu đề";
  const coverRel = (m.relationships || []).find(r => r.type === "cover_art");
  const file = coverRel && coverRel.attributes ? coverRel.attributes.fileName : null;
  const coverUrl = file ? `https://uploads.mangadex.org/covers/${m.id}/${file}.256.jpg` : null;
  return { url: m.id, title, coverUrl };
}

const KouhiPlugin = {
  detail(seriesId) {
    try {
      const raw = kouhi.http.get(`${API}/manga/${seriesId}?includes[]=cover_art&includes[]=author&includes[]=artist`);
      const d = JSON.parse(raw).data;
      if (!d) return null;
      const a = d.attributes || {};
      const titles = a.title || {};
      const desc = a.description || {};
      const rel = d.relationships || [];
      const coverRel = rel.find(r => r.type === "cover_art");
      const authorRel = rel.find(r => r.type === "author");
      const artistRel = rel.find(r => r.type === "artist");
      const file = coverRel && coverRel.attributes ? coverRel.attributes.fileName : null;
      return {
        title: titles[LANG] || titles.en || titles["ja-ro"] || Object.values(titles)[0] || null,
        author: authorRel && authorRel.attributes ? authorRel.attributes.name : null,
        artist: artistRel && artistRel.attributes ? artistRel.attributes.name : null,
        synopsis: desc[LANG] || desc.en || Object.values(desc)[0] || null,
        genres: (a.tags || []).map(t => t.attributes && t.attributes.name).filter(x => x),
        status: a.status || null,
        coverUrl: file ? `https://uploads.mangadex.org/covers/${d.id}/${file}.512.jpg` : null
      };
    } catch (e) { return null; }
  },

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
    // Bab "eksternal" hanya menaut ke situs lain (Webnovel, Tappytoon, ...);
    // isinya tidak bisa diambil lewat MangaDex, jadi jangan dipakai.
    return (data.data || [])
      .filter((ch) => {
        const a = ch.attributes || {};
        return !a.externalUrl && (a.pages || 0) > 0;
      })
      .map((ch, idx) => {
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
    return { type: "IMAGES", urls: files.map(f => `${base}/${folder}/${hash}/${f}`) };
  }
};
