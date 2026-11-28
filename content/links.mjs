// ============================================================
//  LINK PENDEK michaelasia.com
//  Daftar link ada di content/links.json (bisa diedit lewat
//  michael.asia/admin/ → "Link pendek"). File ini hanya membacanya.
//   - kode   : huruf kecil, angka, dan tanda minus (contoh: bca-jcb)
//   - tujuan : path di michael.asia (diawali "/") atau URL lengkap
//  Hasil: michaelasia.com/bca-jcb  →  https://michael.asia/review/...
// ============================================================
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const site = JSON.parse(readFileSync(join(DIR, "site.json"), "utf8"));
const list = JSON.parse(readFileSync(join(DIR, "links.json"), "utf8")).links || [];

export const shortDomain = site.shortDomain || "https://michaelasia.com";
export const links = Object.fromEntries(
  list.filter((l) => l.code && l.target).map((l) => [String(l.code).trim().toLowerCase(), String(l.target).trim()])
);
