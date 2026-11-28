// ============================================================
//  PEMBACA KONTEN MICHAEL.ASIA
//  Isi situs disimpan sebagai file JSON agar bisa diedit lewat
//  halaman admin (michael.asia/admin/) atau langsung di GitHub:
//    content/site.json         — nama situs, URL, email
//    content/categories.json   — daftar kategori
//    content/reviews/*.json    — satu file per review (nama file = slug/URL)
//    content/guides/*.json     — satu file per panduan
//    content/links.json        — link pendek michaelasia.com
//  File ini hanya membaca JSON tersebut; tidak perlu diedit.
// ============================================================
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const read = (f) => JSON.parse(readFileSync(join(DIR, f), "utf8"));
const folder = (d) =>
  readdirSync(join(DIR, d))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => ({ slug: f.replace(/\.json$/, ""), ...read(join(d, f)) }));

// Isi artikel ditulis dalam Markdown; dipecah per blok (dipisah baris kosong).
const blocks = (md = "") =>
  String(md).replace(/\r\n/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);

// Gambar dari admin tersimpan sebagai "/img/nama.jpg"; situs memakai nama filenya saja.
const imgName = (v) => (v ? String(v).replace(/^\/?img\//, "").replace(/^\/?content\/images\//, "") : "");

const siteJson = read("site.json");
export const { shortDomain = "https://michaelasia.com", ...site } = siteJson;
export const categories = read("categories.json").categories;

export const reviews = folder("reviews").map((r) => ({
  ...r,
  image: imgName(r.image) || undefined,
  imageCaption: r.imageCaption || undefined,
  specs: Object.fromEntries((r.specs || []).filter((s) => s.label).map((s) => [s.label, s.value ?? ""])),
  pros: r.pros || [],
  cons: r.cons || [],
  body: blocks(r.body),
  gallery: (r.gallery || []).filter((g) => g.file).map((g) => [imgName(g.file), g.caption || ""]),
  sources: (r.sources || []).filter((s) => s.url).map((s) => [s.title || s.url, s.url]),
  checked: r.checked || undefined,
  sample: !!r.sample,
}));

export const guides = folder("guides").map((g) => ({ ...g, body: blocks(g.body) }));

// Cek sederhana agar kesalahan isi cepat ketahuan saat build
const catSlugs = new Set(categories.map((c) => c.slug));
for (const x of [...reviews, ...guides]) {
  if (!catSlugs.has(x.category)) throw new Error(`Kategori "${x.category}" di "${x.slug}" tidak ada di categories.json`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(x.date))) throw new Error(`Tanggal "${x.date}" di "${x.slug}" harus berformat YYYY-MM-DD`);
}
