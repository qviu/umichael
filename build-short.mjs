// Generator pemendek link michaelasia.com → michael.asia
// Jalankan: node build-short.mjs   → hasil di folder dist-short/
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { site, categories, reviews, guides, pages } from "./content/data.mjs";
import { links, shortDomain } from "./content/links.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "dist-short");
const RESERVED = new Set(["404", "index", "assets", "robots.txt", "cname"]);

const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Judul halaman tujuan (untuk ditampilkan saat mengalihkan)
const titles = new Map([
  ["/", site.name],
  ...categories.map((c) => [`/kategori/${c.slug}/`, c.name]),
  ...reviews.map((r) => [`/review/${r.slug}/`, r.title]),
  ...guides.map((g) => [`/panduan/${g.slug}/`, g.title]),
  ["/bandingkan/", "Bandingkan produk"], ["/review/", "Semua review"], ["/panduan/", "Panduan"], ["/kalkulator/", "Kalkulator poin"], ["/rekomendasi/", "Rekomendasi kartu kredit"], ["/promo/", "Promo"], ["/saham/", "Skrining saham syariah JII70"], ["/saham/lq45/", "Skrining saham LQ45"], ["/saham/idx30/", "Skrining saham IDX30"], ["/saham/idx80/", "Skrining saham IDX80"], ["/saham/idxhidiv20/", "Skrining saham IDX High Dividend 20"], ["/saham/kompas100/", "Skrining saham KOMPAS100"], ["/saham/jii/", "Skrining saham syariah JII"], ["/saham/idxbumn20/", "Skrining saham IDXBUMN20"], ["/kalender-dividen/2026/", "Kalender dividen 2026"], ["/kalender-libur-bursa/", "Kalender libur bursa 2026 & 2027"], ["/saham/ipo/", "Daftar saham IPO sejak e-IPO"], ["/saham/syariah/", "Daftar saham syariah Indonesia"], ["/saham/bei/", "Daftar saham Indonesia (BEI)"], ["/saham/sekuritas/", "Daftar sekuritas di Indonesia"], ["/saham/delisting/", "Daftar saham delisting BEI"], ...pages.map((pg) => [`/${pg.slug}/`, pg.title]),
]);

// ---------- validasi ----------
const errors = [], warnings = [], resolved = {};
for (const [code, target] of Object.entries(links)) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code)) errors.push(`Kode "${code}" tidak valid (pakai huruf kecil, angka, dan "-").`);
  if (RESERVED.has(code)) errors.push(`Kode "${code}" dicadangkan sistem.`);
  if (target.startsWith("/")) {
    const path = target.split(/[?#]/)[0];
    if (!titles.has(path)) warnings.push(`"${code}" → ${target} : halaman ini belum ada di michael.asia.`);
    resolved[code] = site.url + target;
  } else if (/^https:\/\//.test(target)) {
    resolved[code] = target;
  } else {
    errors.push(`Tujuan "${code}" harus diawali "/" atau "https://".`);
  }
}
if (errors.length) { console.error("✖ " + errors.join("\n✖ ")); process.exit(1); }

// ---------- template ----------
const head = (title, extra = "") => `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#264d38">
<title>${esc(title)}</title>
<link rel="icon" href="${site.url}/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&display=swap">
${extra}
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px 16px;
    background: radial-gradient(120% 120% at 80% 0%, #33644a 0%, #264d38 45%, #1e3e2c 100%);
    color: #f3f1e6; font: 16px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; text-align: center; }
  .box { max-width: 520px; }
  .logo { font: 400 2.6rem/1 "Lilita One", "Arial Black", sans-serif; color: #ddd65c; text-decoration: none; }
  .logo b { color: #e35fb8; font-weight: 400; } .logo i { color: #f3f1e6; font-style: normal; }
  .line { height: 3px; width: 180px; margin: 14px auto 22px; background: #ddd65c; border-radius: 3px; position: relative; }
  .line::after { content: "♥"; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -55%); color: #e35fb8; font-size: 1.1rem; }
  p { margin: 0 0 10px; color: rgb(243 241 230 / .82); }
  h1 { font-size: 1.15rem; margin: 0 0 22px; color: #f3f1e6; }
  a.btn { display: inline-block; background: #ddd65c; color: #1e3e2c; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 999px; }
  .dots::after { content: ""; animation: d 1.2s steps(4) infinite; }
  @keyframes d { 0% { content: ""; } 25% { content: "."; } 50% { content: ".."; } 75% { content: "..."; } }
</style>
</head>`;
const logo = `<a class="logo" href="${site.url}">michael<i>asia</i></a><div class="line"></div>`;

const redirectPage = (url, title) => `${head(`${title} — ${site.name}`,
  `<link rel="canonical" href="${esc(url)}">
<meta http-equiv="refresh" content="0; url=${esc(url)}">
<script>location.replace(${JSON.stringify(url)});</script>`)}
<body><main class="box">
  ${logo}
  <p class="dots">Mengalihkan</p>
  <h1>${esc(title)}</h1>
  <a class="btn" href="${esc(url)}">Buka halaman →</a>
</main></body></html>`;

// 404: coba cocokkan kode tanpa memedulikan huruf besar/kecil & garis miring
const notFound = `${head(`Link tidak ditemukan — ${site.name}`,
  `<script>(function(){var m=${JSON.stringify(resolved)};var k=decodeURIComponent(location.pathname).toLowerCase().replace(/^\\/+|\\/+$/g,"").replace(/[\\s_]+/g,"-");if(m[k])location.replace(m[k]);})();</script>`)}
<body><main class="box">
  ${logo}
  <h1>Link pendek ini tidak ditemukan.</h1>
  <p>Mungkin salah ketik atau sudah tidak berlaku.</p><br>
  <a class="btn" href="${site.url}">Ke michael.asia →</a>
</main></body></html>`;

// ---------- tulis ----------
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const [code, url] of Object.entries(resolved)) {
  const path = links[code].startsWith("/") ? links[code].split(/[?#]/)[0] : null;
  const title = (path && titles.get(path)) || "Halaman tujuan";
  await mkdir(join(OUT, code), { recursive: true });
  await writeFile(join(OUT, code, "index.html"), redirectPage(url, title));
}
await writeFile(join(OUT, "index.html"), redirectPage(site.url + "/", site.name));
await writeFile(join(OUT, "404.html"), notFound);
await writeFile(join(OUT, "robots.txt"), "User-agent: *\nDisallow: /\n");
await writeFile(join(OUT, "CNAME"), new URL(shortDomain).host + "\n");

const n = Object.keys(resolved).length;
console.log(`✔ Pemendek link: ${n} link → dist-short/`);
for (const [code, url] of Object.entries(resolved)) console.log(`   ${shortDomain.replace("https://", "")}/${code}  →  ${url}`);
for (const w of warnings) console.warn(`⚠ ${w}`);
