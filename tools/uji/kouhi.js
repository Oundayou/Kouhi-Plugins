// Tiruan kecil `kouhi` untuk menguji plugin di Node:
//   kouhi.http.get(url)                 -> HTML (sinkron, lewat curl)
//   kouhi.html.selectText(html, sel)    -> [teks]
//   kouhi.html.selectAttr(html, sel, a) -> [nilai]
//
// Permintaan dibuat sinkron dengan curl supaya plugin yang ditulis untuk
// kontrak Kouhi (get sinkron) bisa langsung dijalankan tanpa diubah.

const { execFileSync } = require("node:child_process");
const { create } = require("./html");

const UA =
  "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

// Beberapa API menolak UA browser (MangaDex justru menyuruh memakai UA
// non-browser), jadi host API memakai UA aplikasi.
const UA_API = "KouhiReader/1.0 (Android)";

function pilihUA(url) {
  try {
    const h = new URL(url).hostname;
    if (h === "api.mangadex.org" || h === "uploads.mangadex.org") return UA_API;
  } catch (e) {
    // biarkan UA bawaan
  }
  return UA;
}

// Batas waktu satu permintaan. Pemantauan rutin memakai 8 dtk supaya situs
// mati tidak menahan seluruh pemeriksaan.
const BATAS = Number(process.env.KOUHI_TIMEOUT_MS || 25000);

const cache = new Map();
const catatan = [];

function get(url) {
  if (cache.has(url)) return cache.get(url);
  const mulai = Date.now();
  let isi = "";
  let kode = "000";
  let akhir = "";
  try {
    isi = execFileSync(
      "curl",
      [
        "-g", "-sS", "-L", "--compressed", "-m", String(Math.max(3, Math.ceil(BATAS / 1000))),
        "-A", pilihUA(url),
        "-H", "Accept-Language: id,en;q=0.8",
        // %{url_effective} memperlihatkan ke mana redirect berakhir, supaya
        // pantau bisa melaporkan situs yang pindah domain.
        "-w", "\n__KODE__%{http_code}\n__URL__%{url_effective}",
        url,
      ],
      { maxBuffer: 64 * 1024 * 1024, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
    );
    const m = isi.match(/\n__KODE__(\d{3})\n__URL__([^\n]*)$/);
    if (m) {
      kode = m[1];
      akhir = m[2];
      isi = isi.slice(0, m.index);
    }
  } catch (e) {
    isi = "";
    kode = "gagal";
  }
  catatan.push({ url, kode, akhir, ms: Date.now() - mulai, ukuran: isi.length });
  cache.set(url, isi);
  return isi;
}

const kouhi = {
  http: { get },
  html: {
    selectText(html, selector) {
      return create(html).selectText(html, selector);
    },
    selectAttr(html, selector, attr) {
      return create(html).selectAttr(html, selector, attr);
    },
  },
};

function laporan() {
  return catatan.slice();
}

module.exports = { kouhi, get, laporan, UA };
