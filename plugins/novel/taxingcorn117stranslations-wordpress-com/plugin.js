// Plugin Kouhi Reader — mesin baca universal (di-generate otomatis).
// Jangan edit berkas ini langsung; ubah tools/universal_plugin.js.tmpl lalu
// jalankan `python3 tools/generate_plugins.py`.
//
// Semua situs dibaca LANGSUNG dari jaringan (streaming). Tidak ada unduhan
// wajib: tombol unduh di app hanya dipakai kalau pengguna memilihnya.

const BASE = "https://taxingcorn117stranslations.wordpress.com";
const NAME = "TaxingCorn117's Translations";
const TYPE = "NOVEL";
const ENGINE = "wp";

// ---------- util ----------

function safeGet(url) {
  try {
    return kouhi.http.get(url) || "";
  } catch (e) {
    return "";
  }
}

function textOf(html, selector) {
  try {
    return kouhi.html.selectText(html, selector) || [];
  } catch (e) {
    return [];
  }
}

function attrOf(html, selector, attr) {
  try {
    return kouhi.html.selectAttr(html, selector, attr) || [];
  } catch (e) {
    return [];
  }
}

function clean(value) {
  return String(value == null ? "" : value)
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function absolute(url) {
  var value = clean(url);
  if (!value || value.charAt(0) === "#") return null;
  if (/^data:/i.test(value)) return null;
  if (/^javascript:/i.test(value)) return null;
  if (value.indexOf("//") === 0) return "https:" + value;
  if (value.indexOf("http://") === 0 || value.indexOf("https://") === 0) return value;
  if (value.charAt(0) === "/") return BASE + value;
  return BASE + "/" + value;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function numberOf(label, fallback) {
  var m = String(label).match(
    /(?:chapter|chap|ch|episode|ep|eps|bab|bagian|volume|vol|part)[\s.#:\-]*([0-9]+(?:\.[0-9]+)?)/i
  );
  if (m && m[1]) return parseFloat(m[1]);
  var any = String(label).match(/([0-9]+(?:\.[0-9]+)?)/);
  if (any && any[1]) return parseFloat(any[1]);
  return fallback;
}

function firstSrc(html, selector) {
  var lazy = attrOf(html, selector, "data-src");
  var lazy2 = attrOf(html, selector, "data-lazy-src");
  var original = attrOf(html, selector, "data-original");
  var set = attrOf(html, selector, "srcset");
  var plain = attrOf(html, selector, "src");
  var urls = [];
  var count = Math.max(
    lazy.length,
    lazy2.length,
    original.length,
    set.length,
    plain.length
  );
  for (var i = 0; i < count; i++) {
    var raw =
      clean(lazy[i]) ||
      clean(lazy2[i]) ||
      clean(original[i]) ||
      clean(String(set[i] || "").split(" ")[0]) ||
      clean(plain[i]);
    var url = absolute(raw);
    if (url) urls.push(url);
  }
  return urls;
}

function isJunkImage(url) {
  var lower = String(url).toLowerCase();
  var junk = ["logo", "avatar", "favicon", "banner", "placeholder", "blank.gif", "spinner", "emoji"];
  for (var i = 0; i < junk.length; i++) {
    if (lower.indexOf(junk[i]) >= 0) return true;
  }
  return false;
}

var BLOCKED = [
  "wp-login", "wp-admin", "/feed", "add-to-cart", "replytocom",
  "/tag/", "/category/", "/author/", "/page/", "?s=", "javascript:",
  "/blog/", "/artikel/", "/cara-", "/download/", "/info/", "/privacy", "/dmca",
  "/contact", "/about", "/store", "/login", "/register", "/recently-updated",
  "/manga-tag/", "/manga-artist/", "/creator-studio", "dub.sh/",
  "our-websites", "digital-millennium", "riwayat-baca", "manga-list"
];

var NAV_WORDS = [
  "home", "beranda", "login", "masuk", "daftar", "register", "genre",
  "popular", "terbaru", "latest", "bookmark", "semua komik", "daftar komik",
  "privacy", "dmca", "contact", "about", "tentang", "kontak", "disclaimer",
  "donasi", "donate", "discord", "telegram", "facebook", "twitter", "instagram",
  "favorit", "favorite", "project", "projects", "originals", "original",
  "series list", "daftar series", "novel list", "our websites", "other genres",
  "az list", "a-z list", "all series", "semua series"
];

var JUNK_PATH = /\/(favorit|favorite|project|projects|originals?|series-list|az-lists?|user|login|register|our-websites?|other-gnres?|latest-updates?|updates?|new-update|ranking|leaderboard|top-reader|readers?|sample-page[^\/]*|ios-app|catalog|browse|genres?|categories?|packages?-store|redeem|library|advanced-search|terms[^\/]*|tos|policy|return-policy|support|faq|help|guilds?|cont|others?|premium|copyright|upgrade|wiki|manga-list|riwayat)(\/|$)/i;

var ROOT_LIST = /\/(manga|mangas|manhwa|manhuas?|manhua|comics?|webtoons?|series|novels?|books?|read|search|popular|trending|history|bookmarks?|latest|new|top|completed|ongoing|project|projects|browse|catalog|daftar)(\/)?$/i;

function isSeriesUrl(url) {
  var lower = String(url).toLowerCase();
  if (lower.indexOf(BASE.toLowerCase()) !== 0) return false;
  if (lower === BASE.toLowerCase() || lower === (BASE + "/").toLowerCase()) return false;
  if (lower.indexOf("?") >= 0) return false;
  var pathOnly = lower.replace(/^https?:\/\/[^\/]+/, "");
  if (ROOT_LIST.test(pathOnly)) return false;
  if (JUNK_PATH.test(lower)) return false;
  for (var i = 0; i < BLOCKED.length; i++) {
    if (lower.indexOf(BLOCKED[i]) >= 0) return false;
  }
  return !/\.(jpg|jpeg|png|webp|gif|css|js|svg|woff2?)(\?|$)/i.test(lower);
}

// ---------- daftar kartu ----------
// Setiap entri: [judul, tautan, sampul]. Array disejajarkan per elemen.

function cardSets() {
  if (ENGINE === "madara") {
    return [
      [".page-item-detail .h5 a", ".page-item-detail .h5 a", ".page-item-detail img"],
      [".c-tabs-item__content .h4 a", ".c-tabs-item__content .h4 a", ".c-tabs-item__content img"],
      [".manga__item .manga-title a", ".manga__item .manga-title a", ".manga__item img"]
    ];
  }
  if (ENGINE === "mangathemesia") {
    return [
      [".listupd .bsx .tt", ".listupd .bsx > a", ".listupd .bsx img"],
      [".listupd .bs .tt", ".listupd .bs > a", ".listupd .bs img"],
      [".bsx .tt", ".bsx > a", ".bsx img"],
      [".utao .uta .luf h4 a", ".utao .uta .luf h4 a", ".utao .uta img"]
    ];
  }
  if (ENGINE === "lightnovelwp") {
    return [
      [".novel-item .novel-title a", ".novel-item .novel-title a", ".novel-item img"],
      [".listupd .bsx .tt", ".listupd .bsx > a", ".listupd .bsx img"]
    ];
  }
  return [
    [".bsx .tt", ".bsx > a", ".bsx img"],
    ["article .entry-title a", "article .entry-title a", "article img"],
    [".post-item .entry-title a", ".post-item .entry-title a", ".post-item img"],
    ["h2 a", "h2 a", "img"]
  ];
}

function parseCards(html) {
  var sets = cardSets();
  var out = [];
  var seen = {};
  for (var s = 0; s < sets.length && out.length < 48; s++) {
    var titles = textOf(html, sets[s][0]);
    var links = attrOf(html, sets[s][1], "href");
    var covers = firstSrc(html, sets[s][2]);
    var count = Math.max(titles.length, links.length);
    for (var i = 0; i < count && out.length < 48; i++) {
      var url = absolute(links[i]);
      if (!url || !isSeriesUrl(url) || seen[url]) continue;
      var title = clean(titles[i]) || "";
      if (!title) title = clean(String(links[i] || "").split("/").pop()).replace(/-/g, " ");
      if (!title) continue;
      if (NAV_WORDS.indexOf(title.toLowerCase()) >= 0) continue;
      seen[url] = true;
      out.push({
        url: url,
        title: title.slice(0, 200),
        coverUrl: covers[i] && !isJunkImage(covers[i]) ? covers[i] : null
      });
    }
  }
  if (out.length) return out;
  // Fallback: situs dengan markup kustom. Ambil tautan yang teksnya masuk akal.
  var allLinks = attrOf(html, "a[href]", "href");
  var allText = textOf(html, "a[href]");
  for (var j = 0; j < allLinks.length && out.length < 40; j++) {
    var link = absolute(allLinks[j]);
    var label = clean(allText[j]);
    if (!link || !label || label.length < 3 || label.length > 120) continue;
    if (seen[link] || !isSeriesUrl(link)) continue;
    var lower = label.toLowerCase();
    if (NAV_WORDS.indexOf(lower) >= 0) continue;
    if (/chapter|chap|episode|bab\s|volume|vol\s/i.test(lower)) continue;
    seen[link] = true;
    out.push({ url: link, title: label.slice(0, 200), coverUrl: null });
  }
  return out;
}

// ---------- URL daftar ----------

function listUrl(kind, page) {
  var p = page > 0 ? page : 1;
  if (ENGINE === "madara") {
    if (kind === "popular") {
      return p === 1
        ? BASE + "/manga/?manga-views=week&order=desc"
        : BASE + "/manga/page/" + p + "/?manga-views=week&order=desc";
    }
    return p === 1
      ? BASE + "/manga/?orderby=modified&order=desc"
      : BASE + "/manga/page/" + p + "/?orderby=modified&order=desc";
  }
  if (ENGINE === "mangathemesia") {
    var order = kind === "popular" ? "popular" : "update";
    return p === 1
      ? BASE + "/series/?order=" + order
      : BASE + "/series/page/" + p + "/?order=" + order;
  }
  if (ENGINE === "lightnovelwp") {
    var by = kind === "popular" ? "views" : "latest";
    return p === 1
      ? BASE + "/novel/?m_orderby=" + by
      : BASE + "/novel/page/" + p + "/?m_orderby=" + by;
  }
  return p === 1 ? BASE + "/" : BASE + "/page/" + p + "/";
}

function loadList(kind, page) {
  var urls = [
    listUrl(kind, page),
    BASE + (kind === "popular" ? "/manga/?order=popular" : "/manga/?order=update"),
    page > 1 ? BASE + "/page/" + page + "/" : BASE + "/",
    BASE + "/?s=&post_type=wp-manga"
  ];
  for (var i = 0; i < urls.length; i++) {
    if (!urls[i]) continue;
    var items = parseCards(safeGet(urls[i]));
    if (items.length) return items;
  }
  return [];
}

// ---------- kontrak plugin ----------

var KouhiPlugin = {
  popular: function (page) {
    return loadList("popular", page);
  },

  latest: function (page) {
    return loadList("latest", page);
  },

  search: function (query, page) {
    var p = page > 0 ? page : 1;
    var q = clean(query);
    if (!q) return this.popular(p);
    var encoded = encodeURIComponent(q);
    var urls = [
      p === 1 ? BASE + "/?s=" + encoded : BASE + "/page/" + p + "/?s=" + encoded,
      BASE + "/?s=" + encoded + "&post_type=wp-manga"
    ];
    for (var i = 0; i < urls.length; i++) {
      var items = parseCards(safeGet(urls[i]));
      if (items.length) return items;
    }
    return [];
  },

  detail: function (seriesUrl) {
    try {
      var html = safeGet(seriesUrl);
      if (!html) return null;
      // Selector gabungan mengembalikan urutan dokumen, jadi menu nav di atas halaman
      // bisa menang (mis. h1 "Characters"). Coba per kelompok: h1 dulu, lalu tema lain.
      // h1 yang isinya kata navigasi dilewati supaya logo/menu tidak jadi judul seri.
      var titleSelectors = [
        "h1",
        ".manga-title h1",
        ".entry-title",
        ".post-title h1",
        ".manga-title",
        ".novel-title",
        ".series-title"
      ];
      var title = null;
      for (var t = 0; t < titleSelectors.length && !title; t++) {
        var titles = textOf(html, titleSelectors[t]);
        for (var i = 0; i < titles.length; i++) {
          var calon = clean(titles[i]);
          if (!calon || calon.length < 2) continue;
          if (NAV_WORDS.indexOf(calon.toLowerCase()) >= 0) continue;
          title = calon;
          break;
        }
      }
      if (!title) {
        // Banyak tema menaruh judul hanya di <title> halaman.
        var judulDok = textOf(html, "title");
        if (judulDok.length) {
          title = clean(String(judulDok[0]).split(" - ")[0].split(" | ")[0]) || clean(judulDok[0]);
        }
      }
      var authors = textOf(html, ".author-content a, .author-content, .manga-authors a, .novel-author a");
      var artists = textOf(html, ".artist-content a, .artist-content");
      var synopsis = textOf(
        html,
        ".description-summary p, .summary__content p, #synopsis p, .manga-excerpt p, .entry-content p"
      );
      var genres = textOf(html, ".genres-content a, .genres a, .manga-genres a, .wp-manga-tags-list a, .novel-genres a");
      var status = textOf(html, ".post-status .summary-content, .tsinfo .imptdt, .novel-status");
      var cover = null;
      var coverNodes = firstSrc(html, ".summary_image img, .series-cover img, .thumb img, .novel-cover img, .entry-content img");
      if (coverNodes.length) cover = coverNodes[0];
      if (!cover) {
        var meta = attrOf(html, 'meta[property="og:image"]', "content");
        if (meta.length) cover = absolute(meta[0]);
      }
      var synopsisText = null;
      for (var s = 0; s < synopsis.length; s++) {
        if (clean(synopsis[s]).length > 20) {
          synopsisText = clean(synopsis[s]);
          break;
        }
      }
      if (!title && !synopsisText && !cover && genres.length === 0) return null;
      return {
        title: title,
        author: authors.length ? clean(authors[0]) : null,
        artist: artists.length ? clean(artists[0]) : null,
        synopsis: synopsisText,
        genres: genres.map(clean).filter(function (g) { return !!g; }).slice(0, 20),
        status: status.length ? clean(status[0]) : null,
        coverUrl: cover
      };
    } catch (e) {
      return null;
    }
  },

  chapters: function (seriesUrl) {
    var html = safeGet(seriesUrl);
    if (!html) return [];
    var selectors = [
      "li.wp-manga-chapter a",
      ".eplister a",
      ".eph-num a",
      ".eps a",
      ".chbox a",
      "#chapterlist a",
      ".chapter-list a",
      ".lchx a",
      ".listing-chapters_wrap a",
      ".chapter-item a",
      "a.chapter"
    ];
    var out = [];
    var seen = {};
    for (var s = 0; s < selectors.length && out.length < 2000; s++) {
      var links = attrOf(html, selectors[s], "href");
      var names = textOf(html, selectors[s]);
      for (var i = 0; i < links.length && out.length < 2000; i++) {
        var url = absolute(links[i]);
        if (!url || seen[url]) continue;
        if (url.indexOf(BASE) !== 0) continue;
        if (/#/.test(url)) continue;
        var name = clean(names[i]) || "Chapter " + (out.length + 1);
        if (name.length > 160) name = name.slice(0, 160);
        seen[url] = true;
        out.push({ url: url, name: name, number: numberOf(name, out.length + 1) });
      }
      if (out.length) break;
    }
    if (!out.length) {
      // Fallback: tautan chapter dengan pola URL/teks, untuk tema kustom.
      var key = seriesUrl.toLowerCase().split("#")[0].split("?")[0].replace(/\/+$/, "");
      var keySlug = key.split("/").pop() || "";
      var allLinks = attrOf(html, "a[href]", "href");
      var allText = textOf(html, "a[href]");
      for (var j = 0; j < allLinks.length && out.length < 2000; j++) {
        var link = absolute(allLinks[j]);
        var label = clean(allText[j]);
        if (!link || !label || seen[link]) continue;
        if (link.indexOf(BASE) !== 0 || /#/.test(link)) continue;
        var sameSeries = keySlug.length > 2 && link.toLowerCase().indexOf(keySlug) >= 0;
        if (!sameSeries) continue;
        var looksChapter =
          /(chapter|chap|ch-|episode|eps|bab|part|volume)[\s._\/-]*\d/i.test(link) ||
          /(chapter|chap|episode|bab|bagian|volume|part)\s*[\d]/i.test(label);
        if (!looksChapter) continue;
        if (label.length > 160) label = label.slice(0, 160);
        seen[link] = true;
        out.push({ url: link, name: label, number: numberOf(label, out.length + 1) });
      }
    }
    return out;
  },

  content: function (chapterUrl) {
    var html = safeGet(chapterUrl);
    if (!html) throw new Error("Halaman chapter tidak bisa dibuka");

    var textSelectors = [
      "#chapter-content p",
      "#chapterbody p",
      ".text-left p",
      ".chapter-content p",
      ".entry-content p",
      "#content p",
      ".reading-content p",
      "article p"
    ];
    var imageSelectors = [
      ".reading-content img",
      "#readerarea img",
      ".chapter-content img",
      ".main-reading-area img",
      ".reader-area img",
      ".entry-content img",
      ".text-left img",
      "article img"
    ];

    if (TYPE === "NOVEL" || ENGINE === "lightnovelwp") {
      var novel = extractText(html, textSelectors);
      if (novel) return novel;
    }

    for (var i = 0; i < imageSelectors.length; i++) {
      var images = firstSrc(html, imageSelectors[i]).filter(function (u) {
        return !isJunkImage(u);
      });
      if (images.length) {
        return {
          type: "IMAGES",
          urls: images,
          headers: { "Referer": BASE + "/" }
        };
      }
    }

    var fallback = extractText(html, textSelectors);
    if (fallback) return fallback;
    throw new Error("Tidak menemukan gambar atau teks di halaman ini");
  }
};

function extractText(html, selectors) {
  var best = [];
  var bestScore = 0;
  for (var i = 0; i < selectors.length; i++) {
    var lines = textOf(html, selectors[i]).map(clean).filter(function (line) {
      return line.length >= 15;
    });
    var score = 0;
    for (var j = 0; j < lines.length; j++) score += lines[j].length;
    if (score > bestScore) {
      best = lines;
      bestScore = score;
    }
  }
  if (best.length < 2 || bestScore < 160) return null;
  return {
    type: "TEXT",
    html: best.map(function (line) { return "<p>" + escapeHtml(line) + "</p>"; }).join("\n")
  };
}
