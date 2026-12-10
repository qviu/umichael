// ============================================================
//  PEMBACA KONTEN MICHAEL.ASIA
//  Isi situs disimpan sebagai file JSON agar bisa diedit lewat
//  halaman admin (michael.asia/admin/) atau langsung di GitHub:
//    content/site.json         — nama situs, URL, email
//    content/categories.json   — daftar kategori
//    content/reviews/*.json    — satu file per review (nama file = slug/URL)
//    content/guides/*.json     — satu file per panduan
//    content/pages/*.json      — halaman statis (Tentang, Disclaimer, …)
//    content/news/*.json       — berita terkini untuk news ticker & halaman /berita/
//    content/promos/*.json     — promo yang sedang berlaku (halaman /promo/)
//    content/links.json        — link pendek michaelasia.com
//  File ini hanya membaca JSON tersebut; tidak perlu diedit.
//
//  Toleran terhadap kesalahan: konten yang rusak (JSON tidak valid,
//  kategori sudah dihapus, tanggal salah) DILEWATI dengan peringatan,
//  bukan menggagalkan seluruh situs. Peringatan tampil di log build
//  (GitHub → Actions).
// ============================================================
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
export const warnings = [];
const seen = globalThis.__michaelWarned || (globalThis.__michaelWarned = new Set());
const warn = (m) => {
  warnings.push(m);
  if (seen.has(m)) return;
  seen.add(m);
  // Di GitHub Actions, tampil sebagai kotak peringatan kuning di halaman hasil workflow
  console.warn(process.env.GITHUB_ACTIONS ? `::warning title=Konten dilewati::${m}` : `⚠ ${m}`);
};

const read = (f, fallback) => {
  try { return JSON.parse(readFileSync(join(DIR, f), "utf8")); }
  catch (e) {
    if (fallback === undefined) throw new Error(`File ${f} tidak bisa dibaca: ${e.message}`);
    warn(`File ${f} tidak bisa dibaca (${e.message}) — dilewati.`);
    return fallback;
  }
};
const folder = (d) =>
  existsSync(join(DIR, d))
    ? readdirSync(join(DIR, d))
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((f) => {
          const o = read(join(d, f), null);
          return o && { slug: f.replace(/\.json$/, ""), file: `${d}/${f}`, ...o };
        })
        .filter(Boolean)
    : [];

// Isi artikel ditulis dalam Markdown; dipecah per blok (dipisah baris kosong).
const blocks = (md = "") =>
  String(md).replace(/\r\n/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);

// Gambar dari admin tersimpan sebagai "/img/nama.jpg"; situs memakai nama filenya saja.
const imgName = (v) => (v ? String(v).replace(/^\/?img\//, "").replace(/^\/?content\/images\//, "") : "");

const siteJson = read("site.json");
export const { shortDomain = "https://michaelasia.com", ...site } = siteJson;
export const categories = (read("categories.json", { categories: [] }).categories || []).filter((c) => {
  if (!c.slug || !c.name) { warn(`Kategori tanpa kode/nama di categories.json — dilewati.`); return false; }
  return true;
});
const catSlugs = new Set(categories.map((c) => c.slug));

const valid = (x, required) => {
  for (const k of required) if (!x[k]) { warn(`${x.file}: kolom "${k}" kosong — dilewati.`); return false; }
  if (x.category !== undefined && !catSlugs.has(x.category)) {
    warn(`${x.file}: kategori "${x.category}" tidak ada (mungkin sudah dihapus) — dilewati. Pilih kategori lain lewat admin.`);
    return false;
  }
  if (x.date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(x.date))) {
    warn(`${x.file}: tanggal "${x.date}" harus berformat YYYY-MM-DD — dilewati.`);
    return false;
  }
  return true;
};

// Catatan pemakaian / update bertanggal (review & panduan): terbaru di atas; tulisan awal tidak ditimpa
const withUpdates = (x) => {
  const updates = (x.updates || [])
    .filter((u) => u && /^\d{4}-\d{2}-\d{2}$/.test(String(u.date || "").slice(0, 10)) && String(u.body || "").trim())
    .map((u) => ({ date: String(u.date).slice(0, 10), title: String(u.title || "").trim(), body: blocks(u.body) }))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { ...x, updates, updated: updates[0]?.date || "" };
};

const allReviews = folder("reviews")
  .filter((r) => valid(r, ["title", "product", "category", "date"]))
  .map((r) => ({
    ...r,
    price: r.price || "",
    summary: r.summary || "",
    verdict: r.verdict || "",
    image: imgName(r.image) || undefined,
    imageCaption: r.imageCaption || undefined,
    specs: Object.fromEntries((r.specs || []).filter((s) => s && s.label).map((s) => [s.label, s.value ?? ""])),
    pros: (r.pros || []).filter(Boolean),
    cons: (r.cons || []).filter(Boolean),
    body: blocks(r.body),
    gallery: (r.gallery || []).filter((g) => g && g.file).map((g) => [imgName(g.file), g.caption || ""]),
    sources: (r.sources || []).filter((s) => s && s.url).map((s) => [s.title || s.url, s.url]),
    checked: r.checked || undefined,
    sample: !!r.sample,
  }))
  .map(withUpdates);
// Review contoh otomatis disembunyikan begitu kategorinya sudah punya review asli
export const reviews = allReviews.filter((r) => !r.sample || !allReviews.some((x) => !x.sample && x.category === r.category));

export const guides = folder("guides")
  .filter((g) => valid(g, ["title", "category", "date"]))
  .map((g) => withUpdates({ ...g, summary: g.summary || "", body: blocks(g.body) }));

// Halaman statis: alamatnya /<nama-file>/. Nama yang dipakai sistem tidak boleh dipakai.
const RESERVED = new Set(["review", "panduan", "kategori", "bandingkan", "cari", "admin", "img", "assets", "404"]);
export const pages = folder("pages")
  .filter((p) => {
    if (RESERVED.has(p.slug)) { warn(`${p.file}: nama "${p.slug}" dipakai sistem — ganti nama halaman.`); return false; }
    return valid(p, ["title"]);
  })
  .map((p) => ({ ...p, body: blocks(p.body), order: Number(p.order) || 99, showInFooter: p.showInFooter !== false }))
  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

// Berita terkini (news ticker). Kategori opsional; berita yang lewat tanggal "until" diarsipkan:
// tidak tampil di ticker, tetapi tetap ada di bagian Arsip halaman /berita/.
// Tanggal hari ini menurut WIB (deploy harian berjalan ±00.07 WIB)
export const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
export const news = folder("news")
  .filter((n) => {
    if (!n.title || !/^\d{4}-\d{2}-\d{2}$/.test(String(n.date))) { warn(`${n.file}: judul/tanggal (YYYY-MM-DD) wajib diisi — dilewati.`); return false; }
    if (n.category && !catSlugs.has(n.category)) { warn(`${n.file}: kategori "${n.category}" tidak ada — ditampilkan sebagai berita umum.`); n.category = ""; }
    return true;
  })
  .map((n) => {
    const until = String(n.until || "").slice(0, 10);
    return { ...n, link: String(n.link || "").trim(), until, archived: !!until && until < today };
  })
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

// Penjelasan kelayakan Welcome Bonus
export const ELIGIBILITY = {
  ntb: { short: "NTB", label: "NTB (New to Bank)", desc: "khusus yang belum punya hubungan apa pun dengan bank penerbit — tanpa tabungan, pinjaman, maupun kartu kredit. Yang sudah punya tabungan di bank tersebut lalu mengajukan kartu kredit pertama biasanya tidak termasuk NTB" },
  ntc: { short: "NTC", label: "NTC (New to Card)", desc: "khusus yang belum pernah punya kartu kredit dari bank penerbit, meskipun sudah punya tabungan atau produk lain di bank tersebut" },
  first: { short: "Pengajuan pertama", label: "Pengajuan pertama kartu ini", desc: "untuk pengajuan pertama jenis kartu ini sebagai kartu utama — tetap berlaku meskipun sudah punya kartu kredit lain dari bank yang sama, tetapi tidak berlaku untuk kartu tambahan, re-open, atau pengajuan kedua kartu yang sama" },
};

// Promo & Welcome Bonus. Wajib: judul. Tanggal berakhir opsional (kosong = berlaku hingga diubah penerbit).
// Yang lewat tanggal berakhir pindah ke "Promo berakhir".
const reviewSlugs = new Set(reviews.map((r) => r.slug));
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const dayDiff = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
export const promos = folder("promos")
  .filter((p) => {
    if (!p.title) { warn(`${p.file}: judul wajib diisi — dilewati.`); return false; }
    if (p.end && !isDate(p.end)) { warn(`${p.file}: tanggal berakhir harus YYYY-MM-DD — dianggap tanpa batas waktu.`); p.end = ""; }
    if (p.start && !isDate(p.start)) { warn(`${p.file}: tanggal mulai harus YYYY-MM-DD — diabaikan.`); p.start = ""; }
    if (p.category && !catSlugs.has(p.category)) { warn(`${p.file}: kategori "${p.category}" tidak ada — diabaikan.`); p.category = ""; }
    const missing = (p.reviews || []).filter((s) => s && !reviewSlugs.has(s));
    if (missing.length) warn(`${p.file}: review ${missing.join(", ")} tidak ada — diabaikan.`);
    return true;
  })
  .map((p) => {
    const start = String(p.start || "").slice(0, 10), end = String(p.end || "").slice(0, 10);
    return {
      ...p, start, end,
      reviews: (p.reviews || []).filter((s) => reviewSlugs.has(s)), issuer: String(p.issuer || "").trim(),
      body: blocks(p.body), image: imgName(p.image) || undefined, link: String(p.link || "").trim(), code: String(p.code || "").trim(), codeLabel: String(p.codeLabel || "").trim(), affiliate: !!p.affiliate, featured: !!p.featured, affiliateNote: String(p.affiliateNote || "").trim(),
      kind: p.kind === "welcome" ? "welcome" : "promo",
      eligibility: Object.hasOwn(ELIGIBILITY, p.eligibility) ? p.eligibility : "",
      ended: !!end && end < today, upcoming: !!start && start > today, daysLeft: end ? dayDiff(today, end) : null,
    };
  })
  .sort((a, b) => (a.end || "9999").localeCompare(b.end || "9999") || a.title.localeCompare(b.title));

// Promo menempel ke review jika dipilih langsung, atau (tanpa pilihan review) ke semua review sekategori —
// dibatasi ke bank/penerbit yang sama bila kolom "issuer" diisi (mis. promo CIMB Niaga tidak menempel ke kartu BCA).
export const promoMatches = (p, r) => p.reviews.includes(r.slug) || (!p.reviews.length && p.category === r.category &&
  (!p.issuer || `${r.product} ${r.title}`.toLowerCase().includes(String(p.issuer).toLowerCase())));
// Kelebihan otomatis dari promo & Welcome Bonus yang sedang berlaku: muncul di review, perbandingan, dan
// konten Instagram produk terkait, lalu hilang sendiri setelah promo berakhir (deploy harian).
const longDate = (d) => new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
for (const r of reviews) {
  const live = promos.filter((p) => !p.ended && !p.upcoming && promoMatches(p, r));
  r.promoPros = live.filter((p) => p.asPro !== false).map((p) => p.kind === "welcome"
    ? `Welcome Bonus${p.eligibility ? ` (${ELIGIBILITY[p.eligibility].short})` : ""}: ${p.title}${p.end ? ` (s.d. ${longDate(p.end)})` : ""}`
    : `Promo berlaku: ${p.title}${p.end ? ` (s.d. ${longDate(p.end)})` : ""}`);
  r.pros = [...r.pros, ...r.promoPros];
  // Baris "Welcome Bonus" di spesifikasi/perbandingan diisi otomatis dari promo jenis welcome bonus
  for (const k of Object.keys(r.specs)) if (k.toLowerCase() === "welcome bonus") delete r.specs[k];
  const wb = live.filter((p) => p.kind === "welcome");
  if (wb.length) r.specs["Welcome Bonus"] = wb.map((p) => `${p.title}${p.eligibility ? ` (${ELIGIBILITY[p.eligibility].short})` : ""}`).join("; ");
  else if (reviews.some((x) => x !== r && x.category === r.category)) r.specs["Welcome Bonus"] = "Tidak ada saat ini";
}
