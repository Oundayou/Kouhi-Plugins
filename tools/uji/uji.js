// Menjalankan satu plugin dan mengembalikan hasil terstruktur (JSON).
// Dipakai oleh `jalan.js` (cetak manusia) dan `tools/pantau/pantau.py`
// (pembanding dengan rekaman dasar).
//
//   const { jalankan } = require("./uji");
//   jalankan("plugins/comic/x/plugin.js") -> { tahap: {...}, http: [...] }
//
// Tidak ada proses yang keluar; semua galat ditangkap dan dicatat.

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { kouhi, laporan } = require("./kouhi");

function muat(berkas) {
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
  vm.runInContext(kode + "\n;globalThis.__plugin = KouhiPlugin;", sandbox, {
    filename: path.basename(berkas),
    timeout: 120000,
  });
  return sandbox.__plugin;
}

function jam(fn) {
  const mulai = Date.now();
  try {
    return { hasil: fn(), ms: Date.now() - mulai };
  } catch (e) {
    return { galat: String((e && e.message) || e), ms: Date.now() - mulai };
  }
}

// URL yang jelas bukan halaman seri (tombol acak, halaman koin, pencarian, dll).
// Dipakai untuk memilih seri uji supaya perbandingan antar hari tidak tertukar.
const BUKAN_KATA = new Set(
  ("random coin coins search browse genre genres tag tags filter latest popular " +
    "library bookmark bookmarks login register rekrut recruitment category author " +
    "artist status type page contact about privacy dmca terms advertise advertising " +
    "ads disclaimer iklan pasang kontak tentang privasi ketentuan bantuan donasi " +
    "kebijakan").split(" ")
);

function bukanSeri(jalur) {
  if (/[?&]/.test(jalur)) return true;
  for (const bagian of jalur.split("/").filter(Boolean)) {
    for (const kata of bagian.toLowerCase().split(/[-_.]/)) {
      if (BUKAN_KATA.has(kata)) return true;
    }
  }
  return false;
}

// Pilih URL yang masuk akal sebagai halaman seri.
function pilihUrls(daftar, batas = 8) {
  const hasil = [];
  for (const x of daftar) {
    const u = String((x && x.url) || "").trim();
    if (!u) continue;
    let jalur = u;
    try {
      const j = new URL(u);
      jalur = j.pathname + j.search;
    } catch (e) {
      // URL relatif: periksa apa adanya.
    }
    if (bukanSeri(jalur)) continue;
    const bagian = jalur.split("/").filter(Boolean);
    if (!bagian.length) continue;
    hasil.push(u);
    if (hasil.length >= batas) break;
  }
  return hasil;
}

function ringkasDaftar(nilai) {
  const isi = Array.isArray(nilai) ? nilai : [];
  const denganSampul = isi.filter((x) => x && x.coverUrl).length;
  const aneh = isi.filter((x) =>
    /^(loading|memuat|not found|404|error|halaman tidak|akses ditolak)/i.test(
      String((x && x.title) || "").trim()
    )
  ).length;
  return {
    jumlah: isi.length,
    sampul: denganSampul,
    aneh,
    contoh: isi.slice(0, 3).map((x) => String((x && x.title) || "").slice(0, 80)),
    url: pilihUrls(isi, 1)[0] || null,
  };
}

function potong(n, batas) {
  return String(n == null ? "" : n).replace(/\s+/g, " ").trim().slice(0, batas);
}

function jalankan(berkas, opsi = {}) {
  const kataCoba = opsi.cari ? [opsi.cari] : ["one piece", "shadow", "solo", "love"];
  const tahap = {};
  const hasil = { berkas, tahap, http: [], galat: [] };

  // Selalu sertakan catatan HTTP, termasuk saat pengujian berhenti lebih awal.
  function tutup() {
    hasil.http = laporan().map((p) => ({
      url: p.url,
      kode: p.kode,
      akhir: p.akhir,
      ms: p.ms,
      ukuran: p.ukuran,
    }));
    return hasil;
  }
  let plugin;
  try {
    plugin = muat(berkas);
  } catch (e) {
    hasil.galat.push("muat: " + String((e && e.message) || e));
    return tutup();
  }
  if (!plugin) {
    hasil.galat.push("muat: KouhiPlugin tidak ada");
    return tutup();
  }

  const kandidat = [];
  const daftarTahap = opsi.cepat ? ["popular"] : ["popular", "latest"];
  if (opsi.cepat) tahap.latest = { dilewati: true };
  for (const nama of daftarTahap) {
    const r = jam(() => plugin[nama](1));
    if (r.galat) {
      tahap[nama] = { galat: r.galat, ms: r.ms };
      hasil.galat.push(nama + ": " + r.galat);
      continue;
    }
    tahap[nama] = ringkasDaftar(r.hasil);
    tahap[nama].ms = r.ms;
    if (!tahap[nama].jumlah) hasil.galat.push(nama + ": kosong");
    else kandidat.push(...pilihUrls(r.hasil));
  }

  let pencarian = null;
  let hasilCari = null;
  for (const kata of kataCoba) {
    const r = jam(() => plugin.search(kata, 1));
    if (r.galat) {
      hasil.galat.push("search: " + r.galat);
      continue;
    }
    const s = ringkasDaftar(r.hasil);
    s.ms = r.ms;
    s.kata = kata;
    if (s.jumlah) {
      pencarian = s;
      hasilCari = r.hasil;
      break;
    }
  }
  tahap.search = pencarian || { jumlah: 0, galat: "kosong untuk semua kata uji" };
  const kandidatCari = [];
  if (!pencarian) hasil.galat.push("search: kosong");
  else kandidatCari.push(...pilihUrls(hasilCari, 8));

  // Seri uji. Kalau pemeriksaan sebelumnya sudah punya seri, coba itu dulu
  // supaya perbandingan antar hari memakai seri yang sama. Kalau tidak bisa,
  // cari kandidat pertama yang benar-benar punya judul dan daftar bab.
  const calon = [];
  if (opsi.seri) calon.push(opsi.seri);
  for (const u of kandidat.concat(kandidatCari)) {
    if (!calon.includes(u)) calon.push(u);
  }

  let seri = null;
  let d = null;
  let c = null;
  let cadangan = null;
  // URL simpanan yang jelas bukan halaman seri (mis. /random atau /coins)
  // diabaikan walau datang dari rekaman dasar.
  let calonDipakai = calon;
  if (opsi.seri) {
    let jalur = opsi.seri;
    try {
      const j = new URL(opsi.seri);
      jalur = j.pathname + j.search;
    } catch (e) {
      // biarkan apa adanya
    }
    if (bukanSeri(jalur)) calonDipakai = calon.filter((u) => u !== opsi.seri);
  }
  for (const u of calonDipakai.slice(0, 5)) {
    const du = jam(() => plugin.detail(u));
    if (du.galat || !du.hasil) continue;
    const cu = jam(() => plugin.chapters(u));
    const jml = !cu.galat && Array.isArray(cu.hasil) ? cu.hasil.length : 0;
    if (!cadangan) cadangan = { seri: u, d: du, c: cu };
    if (du.hasil.title && jml >= 2) {
      seri = u;
      d = du;
      c = cu;
      break;
    }
  }
  if (!seri) {
    if (!cadangan) {
      tahap.detail = { kosong: true, galat: "tidak ada halaman seri yang terbaca" };
      hasil.galat.push("detail: tidak ada halaman seri yang terbaca");
      return tutup();
    }
    seri = cadangan.seri;
    d = cadangan.d;
    c = cadangan.c;
  }

  if (d.galat) {
    tahap.detail = { galat: d.galat, ms: d.ms };
    hasil.galat.push("detail: " + d.galat);
  } else if (!d.hasil) {
    tahap.detail = { kosong: true, ms: d.ms };
    hasil.galat.push("detail: null");
  } else {
    tahap.detail = {
      judul: potong(d.hasil.title, 120),
      penulis: potong(d.hasil.author, 80),
      status: potong(d.hasil.status, 60),
      genre: Array.isArray(d.hasil.genres) ? d.hasil.genres.length : 0,
      ringkasan: potong(d.hasil.synopsis, 400),
      sampul: Boolean(d.hasil.coverUrl),
      ms: d.ms,
      url: seri,
    };
    if (!tahap.detail.judul) hasil.galat.push("detail: judul kosong");
  }

  let daftarBab = [];
  if (c.galat) {
    tahap.bab = { galat: c.galat, ms: c.ms };
    hasil.galat.push("bab: " + c.galat);
  } else {
    const daftar = Array.isArray(c.hasil) ? c.hasil : [];
    daftarBab = daftar;
    const nomor = daftar
      .map((b) => Number(b && b.number))
      .filter((n) => isFinite(n));
    tahap.bab = {
      jumlah: daftar.length,
      nomorMax: nomor.length ? Math.max.apply(null, nomor) : null,
      contoh: daftar.slice(0, 3).map((b) => potong(b && b.name, 80)),
      ms: c.ms,
    };
    if (!daftar.length) hasil.galat.push("bab: kosong");
    else tahap.bab.url = String(daftar[daftar.length - 1].url || "");
  }

  // Isi bab: coba beberapa bab, bukan hanya yang terakhir. Banyak novel
  // menaruh bab terbaru di balik bayar/iklan, sementara bab lama tetap bebas.
  if (daftarBab.length) {
    const indeks = [0, daftarBab.length - 1, Math.floor(daftarBab.length / 2)];
    const dicoba = [];
    for (const i of indeks) {
      if (i >= 0 && i < daftarBab.length && !dicoba.includes(i)) dicoba.push(i);
    }
    let menang = null;
    let pesanGagal = null;
    for (const i of dicoba) {
      const url = String((daftarBab[i] && daftarBab[i].url) || "");
      if (!url) continue;
      const t = jam(() => plugin.content(url));
      if (t.galat) {
        pesanGagal = pesanGagal || t.galat;
        continue;
      }
      const isi = t.hasil || {};
      if (isi.type === "IMAGES") {
        const urls = Array.isArray(isi.urls) ? isi.urls : [];
        if (urls.length) {
          menang = { tipe: "IMAGES", jumlah: urls.length, ms: t.ms };
          break;
        }
        pesanGagal = pesanGagal || "gambar kosong";
      } else if (isi.type === "TEXT") {
        const teks = String(isi.html || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (teks.length >= 200) {
          menang = { tipe: "TEXT", panjang: teks.length, ms: t.ms };
          break;
        }
        pesanGagal = pesanGagal || "teks terlalu pendek";
      } else {
        pesanGagal = pesanGagal || "bentuk tidak dikenal";
      }
    }
    if (menang) {
      tahap.isi = menang;
    } else {
      tahap.isi = { galat: pesanGagal || "isi bab tidak terbaca", ms: 0 };
      hasil.galat.push("isi: " + (pesanGagal || "isi bab tidak terbaca"));
    }
  }

  return tutup();
}

module.exports = { jalankan };

if (require.main === module) {
  const berkas = process.argv[2];
  if (!berkas) {
    console.error("Pemakaian: node uji.js <plugin.js> [--cari kata]");
    process.exit(2);
  }
  const i = process.argv.indexOf("--cari");
  const s = process.argv.indexOf("--seri");
  const hasil = jalankan(berkas, {
    cari: i > 0 ? process.argv[i + 1] : null,
    seri: s > 0 ? process.argv[s + 1] : null,
    cepat: process.argv.includes("--cepat"),
  });
  process.stdout.write(JSON.stringify(hasil, null, 1) + "\n");
  process.exit(hasil.galat.length ? 1 : 0);
}
