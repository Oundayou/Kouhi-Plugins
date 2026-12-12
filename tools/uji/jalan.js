// Uji satu plugin Kouhi terhadap situs aslinya.
//
//   node tools/uji/jalan.js <plugin.js> [--cari "kata kunci"] [--diam]
//
// Yang diuji: popular(1), latest(1), search, detail, chapters, content.
// Keluaran: jumlah hasil, contoh 3 baris, waktu, serta galat yang muncul.
//
// Nilai kembali (exit code): 1 bila ada tahap yang gagal/ kosong.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { kouhi, laporan } = require("./kouhi");

function arg(nama, bawaan) {
  const i = process.argv.indexOf("--" + nama);
  return i > 0 ? process.argv[i + 1] : bawaan;
}

const berkas = process.argv[2];
if (!berkas) {
  console.error("Pemakaian: node jalan.js <plugin.js> [--cari kata]");
  process.exit(2);
}

const kode = fs.readFileSync(berkas, "utf8");
const sandbox = {
  kouhi,
  console: { log: () => {}, warn: () => {}, error: () => {} },
  encodeURIComponent,
  decodeURIComponent,
  URL,
  setTimeout,
  clearTimeout,
};
vm.createContext(sandbox);

const masalah = [];
function gagal(tahap, pesan) {
  masalah.push(`✗ ${tahap}: ${pesan}`);
}

let plugin;
try {
  vm.runInContext(kode + "\n;globalThis.__plugin = KouhiPlugin;", sandbox, {
    filename: path.basename(berkas),
    timeout: 120000,
  });
  plugin = sandbox.__plugin;
} catch (e) {
  console.log(`✗ plugin gagal dimuat: ${e.message}`);
  process.exit(1);
}
if (!plugin) {
  console.log("✗ KouhiPlugin tidak didefinisikan");
  process.exit(1);
}

function jam(fn) {
  const t = Date.now();
  try {
    return { hasil: fn(), ms: Date.now() - t };
  } catch (e) {
    return { galat: e.message, ms: Date.now() - t };
  }
}

function potong(s, n) {
  s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

const diam = process.argv.includes("--diam");
function tulis(...a) {
  if (!diam) console.log(...a);
}

const daftar = [];
for (const tahap of ["popular", "latest"]) {
  const r = jam(() => plugin[tahap](1));
  if (r.galat) {
    gagal(tahap, r.galat);
    continue;
  }
  const isi = Array.isArray(r.hasil) ? r.hasil : [];
  tulis(`${tahap}: ${isi.length} hasil, ${r.ms} ms`);
  isi.slice(0, 3).forEach((x) => tulis(`   • ${potong(x.title, 46)} | ${potong(x.url, 70)}`));
  if (!isi.length) gagal(tahap, "kosong");
  if (isi.length) daftar.push(isi[0]);
}

// Satu kata kunci bisa saja memang tidak ada di situs (mis. situs novel tanpa
// "One Piece"), jadi beberapa kata dicoba sebelum dianggap gagal.
const kataCoba = arg("cari") ? [arg("cari")] : ["one piece", "shadow", "solo", "love"];
{
  let berhasil = 0;
  let galatTerakhir = null;
  for (const kata of kataCoba) {
    const r = jam(() => plugin.search(kata, 1));
    if (r.galat) {
      galatTerakhir = r.galat;
      continue;
    }
    const isi = Array.isArray(r.hasil) ? r.hasil : [];
    tulis(`search("${kata}"): ${isi.length} hasil, ${r.ms} ms`);
    isi.slice(0, 3).forEach((x) => tulis(`   • ${potong(x.title, 46)}`));
    if (isi.length) {
      berhasil++;
      daftar.push(isi[0]);
      break;
    }
  }
  if (!berhasil) gagal("search", galatTerakhir || "kosong untuk semua kata uji");
}

if (!daftar.length) {
  console.log(masalah.join("\n"));
  console.log("Tidak ada URL seri untuk diuji lebih lanjut.");
  process.exit(1);
}

const seri = daftar[daftar.length - 1];
tulis(`\ndetail: ${seri.url}`);
const d = jam(() => plugin.detail(seri.url));
let judulSeri = null;
if (d.galat) gagal("detail", d.galat);
else if (!d.hasil) gagal("detail", "null");
else {
  judulSeri = d.hasil.title;
  tulis(`   judul: ${potong(d.hasil.title, 60)}`);
  tulis(`   penulis: ${potong(d.hasil.author, 40)} | status: ${potong(d.hasil.status, 20)} | genre: ${(d.hasil.genres || []).length}`);
  tulis(`   ringkasan: ${potong(d.hasil.synopsis, 70)}`);
  tulis(`   sampul: ${potong(d.hasil.coverUrl, 70)} (${d.ms} ms)`);
  if (!d.hasil.title) gagal("detail", "judul kosong");
  if (!d.hasil.coverUrl) tulis("   ! sampul kosong");
  if (!(d.hasil.genres || []).length) tulis("   ! genre kosong");
  if (!d.hasil.synopsis) tulis("   ! ringkasan kosong");
}

const c = jam(() => plugin.chapters(seri.url));
let bab = [];
if (c.galat) gagal("chapters", c.galat);
else {
  bab = Array.isArray(c.hasil) ? c.hasil : [];
  tulis(`\nchapters: ${bab.length} bab, ${c.ms} ms`);
  bab.slice(0, 3).forEach((b) => tulis(`   • ${potong(b.name, 50)} | ${potong(b.url, 66)}`));
  if (!bab.length) gagal("chapters", "kosong");
  const tanpaNomor = bab.filter((b) => b.number == null).length;
  if (tanpaNomor) tulis(`   ! ${tanpaNomor} bab tanpa nomor`);
}

if (bab.length) {
  const bab1 = bab[bab.length - 1];
  tulis(`\ncontent: ${bab1.url}`);
  const t = jam(() => plugin.content(bab1.url));
  if (t.galat) gagal("content", t.galat);
  else {
    const isi = t.hasil || {};
    if (isi.type === "IMAGES") {
      tulis(`   IMAGES: ${isi.urls.length} gambar, ${t.ms} ms`);
      isi.urls.slice(0, 2).forEach((u) => tulis(`   • ${potong(u, 90)}`));
      if (!isi.urls.length) gagal("content", "daftar gambar kosong");
    } else if (isi.type === "TEXT") {
      const teks = String(isi.html || "").replace(/<[^>]+>/g, " ");
      tulis(`   TEXT: ${teks.replace(/\s+/g, " ").trim().length} huruf, ${t.ms} ms`);
      tulis(`   • ${potong(teks, 110)}`);
      if (teks.replace(/\s+/g, " ").trim().length < 200) gagal("content", "teks terlalu pendek");
    } else {
      gagal("content", "bentuk hasil tidak dikenal");
    }
  }
}

const permintaan = laporan();
tulis(`\nHTTP: ${permintaan.length} permintaan`);
const lambat = permintaan.filter((p) => p.ms > 8000);
if (lambat.length) tulis(`   ! ${lambat.length} permintaan > 8 dtk`);

console.log("");
if (masalah.length) {
  console.log(masalah.join("\n"));
  process.exit(1);
}
console.log("✓ semua tahap terisi");
