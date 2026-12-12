// =====================================================================
// TEMPLATE ANIME — KONTRAK USULAN, BELUM DIDUKUNG APLIKASI.
//
// Sayap anime belum punya pemutar stream di Kouhi Reader. Jangan mengisi
// plugins/anime/ dengan berkas ini sampai `stream()` dan resolver embed
// benar-benar ada. Bentuk `content()` di bawah adalah usulan, bukan fakta.
// Lihat docs/FORMAT.md bagian "Usulan kontrak anime".
// =====================================================================

const BASE = "https://example.com";

var KouhiPlugin = {
  popular(page) {
    return parseCards(kouhi.http.get(`${BASE}/anime/?page=${page}`));
  },

  latest(page) {
    return parseCards(kouhi.http.get(`${BASE}/anime/?order=update&page=${page}`));
  },

  search(query, page) {
    const q = encodeURIComponent((query || "").trim());
    if (!q) return this.popular(page);
    return parseCards(kouhi.http.get(`${BASE}/?s=${q}&page=${page}`));
  },

  detail(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    return {
      title: (kouhi.html.selectText(html, "h1") || [])[0] || null,
      synopsis: (kouhi.html.selectText(html, ".synopsis p, .description p") || [])[0] || null,
      genres: kouhi.html.selectText(html, ".genres a"),
      status: (kouhi.html.selectText(html, ".status") || [])[0] || null,
      coverUrl: (kouhi.html.selectAttr(html, ".cover img, .thumb img", "src") || [])[0] || null
    };
  },

  chapters(seriesUrl) {
    const html = kouhi.http.get(seriesUrl);
    const names = kouhi.html.selectText(html, ".episode-list a, .eplister a .epl-title");
    const urls = kouhi.html.selectAttr(html, ".episode-list a, .eplister a", "href");
    return names.map((name, i) => ({
      url: urls[i],
      name: name,
      number: i + 1
    }));
  },

  // USULAN. Adapter aplikasi memetakan streams[0] ke PluginStream.
  content(episodeUrl) {
    const html = kouhi.http.get(episodeUrl);
    const urls = kouhi.html.selectAttr(html, "video source, video[src]", "src");
    const streams = urls.map((url) => ({
      url: url.startsWith("http") ? url : `${BASE}${url}`,
      quality: null,
      headers: { "Referer": BASE + "/" }
    }));
    if (!streams.length) throw new Error("Stream video tidak ditemukan");
    return { type: "VIDEO", streams: streams };
  }
};

function parseCards(html) {
  const titles = kouhi.html.selectText(html, ".listupd .bs .tt h2, .anime-card .title");
  const urls = kouhi.html.selectAttr(html, ".listupd .bs a, .anime-card a", "href");
  const covers = kouhi.html.selectAttr(html, ".listupd .bs img, .anime-card img", "src");
  return titles.map((title, i) => ({
    url: urls[i] && urls[i].startsWith("http") ? urls[i] : `${BASE}${urls[i] || ""}`,
    title: title,
    coverUrl: covers[i] || null
  }));
}
