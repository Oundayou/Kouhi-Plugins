// Uji satu plugin Kouhi terhadap situs aslinya, cetak hasil yang mudah dibaca.
//
//   node tools/uji/jalan.js <plugin.js> [--cari "kata kunci"]
//
// Tahap: popular, latest, search, detail, chapters, content.
// Keluar dengan kode 1 bila ada tahap kosong atau galat.
// Untuk mesin yang sama dalam bentuk JSON, lihat `uji.js`.

const { jalankan } = require("./uji");

const berkas = process.argv[2];
if (!berkas) {
  console.error("Pemakaian: node jalan.js <plugin.js> [--cari kata]");
  process.exit(2);
}
const i = process.argv.indexOf("--cari");
const hasil = jalankan(berkas, { cari: i > 0 ? process.argv[i + 1] : null });
const t = hasil.tahap;

function potong(s, n) {
  s = String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

for (const nama of ["popular", "latest"]) {
  const x = t[nama] || {};
  if (x.galat) {
    console.log(`${nama}: GAGAL (${x.galat})`);
    continue;
  }
  console.log(`${nama}: ${x.jumlah} hasil, ${x.sampul} bersampul, ${x.ms} ms`);
  (x.contoh || []).forEach((j) => console.log(`   • ${potong(j, 46)}`));
}

const s = t.search || {};
if (s.jumlah) {
  console.log(`search("${s.kata}"): ${s.jumlah} hasil, ${s.ms} ms`);
  (s.contoh || []).forEach((j) => console.log(`   • ${potong(j, 46)}`));
} else {
  console.log(`search: GAGAL (${s.galat || "kosong"})`);
}

const d = t.detail || {};
if (d.galat || d.kosong) {
  console.log(`detail: GAGAL (${d.galat || "null"})`);
} else {
  console.log(`\ndetail: ${d.url}`);
  console.log(`   judul: ${potong(d.judul, 60)}`);
  console.log(`   penulis: ${potong(d.penulis, 40)} | status: ${potong(d.status, 24)} | genre: ${d.genre}`);
  console.log(`   ringkasan: ${potong(d.ringkasan, 70)}`);
  console.log(`   sampul: ${d.sampul ? "ada" : "KOSONG"} (${d.ms} ms)`);
}

const b = t.bab || {};
if (b.galat) {
  console.log(`\nchapters: GAGAL (${b.galat})`);
} else {
  console.log(`\nchapters: ${b.jumlah} bab, nomor tertinggi ${b.nomorMax}, ${b.ms} ms`);
  (b.contoh || []).forEach((j) => console.log(`   • ${potong(j, 60)}`));
}

const c = t.isi || {};
if (!b.url) {
  // tidak ada bab untuk diuji
} else if (c.galat) {
  console.log(`\ncontent: GAGAL (${c.galat})`);
} else if (c.tipe === "IMAGES") {
  console.log(`\ncontent: IMAGES ${c.jumlah} gambar, ${c.ms} ms`);
} else if (c.tipe === "TEXT") {
  console.log(`\ncontent: TEXT ${c.panjang} huruf, ${c.ms} ms`);
} else {
  console.log(`\ncontent: ${c.tipe || "kosong"}`);
}

console.log(`\nHTTP: ${hasil.http.length} permintaan`);
const lambat = hasil.http.filter((p) => p.ms > 8000);
if (lambat.length) console.log(`   ! ${lambat.length} permintaan > 8 dtk`);

console.log("");
if (hasil.galat.length) {
  hasil.galat.forEach((g) => console.log("✗ " + g));
  process.exit(1);
}
console.log("✓ semua tahap terisi");
