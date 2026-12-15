// Generator situs statis Michael.asia — tanpa dependensi.
// Jalankan: node build.mjs   → hasil di folder dist/
import { mkdir, writeFile, rm, cp, readdir, stat, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { site, categories, reviews, guides, pages, news, promos, ELIGIBILITY, today, promoMatches } from "./content/data.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "dist");
const YEAR = new Date().getFullYear();

// ---------- util ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Markdown sebaris: **tebal**, *miring*, [teks](https://link)
const inline = (s) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/|mailto:)[^\s)]+)\)/g, (_, t, u) =>
      `<a href="${u}"${u.startsWith("http") ? ' rel="noopener" target="_blank"' : ""}>${t}</a>`);
// ---------- gambar (folder content/images → /img/) ----------
const IMG_DIR = join(ROOT, "content", "images");
const IMG_OK = /\.(jpe?g|png|webp|avif|gif|svg)$/i;
const imgFiles = new Map(); // nama file → ukuran byte
try {
  for (const f of await readdir(IMG_DIR)) if (IMG_OK.test(f)) imgFiles.set(f, (await stat(join(IMG_DIR, f))).size);
} catch {}
const imgWarn = new Set();
const imgSrc = (file, where) => {
  if (!file) return null;
  if (/^https:\/\//.test(file)) return file;
  if (!imgFiles.has(file)) { imgWarn.add(`Gambar "${file}" (${where}) tidak ada di content/images/`); return null; }
  if (imgFiles.get(file) > 600 * 1024) imgWarn.add(`Gambar "${file}" ${Math.round(imgFiles.get(file) / 1024)} KB — sebaiknya dikecilkan (< 300 KB) agar situs cepat.`);
  return `/img/${encodeURIComponent(file)}`;
};
const figure = (file, caption, where, cls = "") => {
  const src = imgSrc(file, where);
  return src ? `<figure class="fig ${cls}"><img src="${src}" alt="${esc(caption || "")}" loading="lazy" decoding="async">${caption ? `<figcaption>${esc(caption)}</figcaption>` : ""}</figure>` : "";
};
// isi artikel: "## Judul", "![keterangan](file.jpg)", atau paragraf
// Isi artikel: blok Markdown — "## Subjudul", "### Subjudul kecil", "![keterangan](file.jpg)",
// daftar ("- butir" / "1. butir"), atau paragraf.
const md = (blocks, where = "") =>
  blocks.map((b) => {
    if (/^#{2,3} /.test(b) && !b.includes("\n")) {
      const lv = b.startsWith("### ") ? 3 : 2;
      return `<h${lv}>${inline(b.replace(/^#+ /, ""))}</h${lv}>`;
    }
    const m = b.match(/^!\[(.*?)\]\((.+?)\)$/);
    if (m) return figure(m[2].replace(/^\/?img\//, "").replace(/^\/?content\/images\//, ""), m[1], where);
    const lines = b.split("\n");
    if (lines.every((l) => /^\s*[-*] /.test(l))) return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*[-*] /, ""))}</li>`).join("")}</ul>`;
    if (lines.every((l) => /^\s*\d+[.)] /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\s*\d+[.)] /, ""))}</li>`).join("")}</ol>`;
    return `<p>${lines.map(inline).join("<br>")}</p>`;
  }).join("\n");
// Urutan "terbaru": tanggal terbit atau tanggal catatan pemakaian/pembaruan terakhir — yang diperbarui naik ke atas
const lastDate = (x) => (x.updated && x.updated > x.date ? x.updated : x.date);
const byDate = (a, b) => lastDate(b).localeCompare(lastDate(a)) || b.date.localeCompare(a.date);
const cat = (slug) => categories.find((c) => c.slug === slug);
const fmtDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

// Review yang punya catatan pemakaian baru (≤ 30 hari) diberi tanda "Diperbarui"
const daysSince = (d) => Math.round((Date.parse(today + "T00:00:00Z") - Date.parse(d + "T00:00:00Z")) / 86400000);
const freshUpdate = (r) => r.updated && daysSince(r.updated) <= 30;
const updBanner = (r, guide = false) => r.updates.length ? `<a class="update-banner" href="#update-${r.updates[0].date}"><strong>📝 Update ${fmtDate(r.updates[0].date)}${r.updates[0].title ? `: ${esc(r.updates[0].title)}` : ""}</strong> <span>Baca ${guide ? "pembaruan" : "catatan pemakaian"} terbaru →</span></a>` : "";
const updByline = (r) => r.updated && r.updated !== r.date ? ` · Diperbarui <time datetime="${r.updated}">${fmtDate(r.updated)}</time>` : "";
const updBadge = (r) => (freshUpdate(r) ? `<span class="badge badge-upd" title="Catatan pemakaian baru ${fmtDate(r.updated)}">📝 Diperbarui</span>` : "");
const updatesSection = (r, guide = false) => !r.updates.length ? "" : `<section class="updates" id="catatan-pemakaian">
    <h2>📝 ${guide ? "Pembaruan" : "Catatan pemakaian"}</h2>
    <p class="muted">${guide ? "Informasi tambahan yang terus diperbarui" : "Pengalaman pemakaian yang terus diperbarui"} — catatan terbaru di paling atas. Tulisan awal ${guide ? "panduan" : "review"} tetap utuh di atas.</p>
    ${r.updates.map((u, i) => `<article class="update${i === 0 ? " is-latest" : ""}" id="update-${u.date}">
      <h3><time datetime="${u.date}">${fmtDate(u.date)}</time>${u.title ? ` · ${esc(u.title)}` : ""}${i === 0 ? ` <span class="badge badge-upd">Terbaru</span>` : ""}</h3>
      <div class="prose">${md(u.body, r.slug)}</div>
    </article>`).join("\n    ")}
  </section>`;
const sortedReviews = [...reviews].sort(byDate);
// ---------- news ticker ----------
const shortDate = (d) => new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const newsLink = (n, inner) => n.link
  ? `<a href="${esc(n.link)}"${/^https?:/.test(n.link) ? ' rel="noopener" target="_blank"' : ""}>${inner}</a>`
  : `<span>${inner}</span>`;
const tickerItems = news.filter((n) => !n.archived).slice(0, 10);
// ---------- kalkulator poin ----------
const SPEND = [
  ["online", "Belanja online (e-commerce, aplikasi, langganan)", 2000000],
  ["umum", "Belanja offline di Indonesia", 3000000],
  ["ekosistem", "Blibli, tiket.com, Ranch Market & Farmers Market", 1000000],
  ["jpkr", "Jepang & Korea Selatan", 0],
  ["sg", "Singapura", 0],
  ["hkcntw", "Hong Kong, China & Taiwan", 0],
  ["lain", "Luar negeri lainnya", 0],
];
const earnCards = sortedReviews.filter((r) => r.earn && Array.isArray(r.earn.rates) && r.earn.rates.length);

// ---------- counter pengunjung (Cloudflare Worker + D1, tanpa cookie) ----------
const counterUrl = /^https:\/\/[a-z0-9.-]+(\/[\w\-./]*)?$/i.test(site.counterUrl || "") ? site.counterUrl.replace(/\/$/, "") : "";
const viewsBadge = (path) => counterUrl ? `<span class="views" data-views="${path}" hidden> · 👁 <span></span> kali dilihat</span>` : "";

// ---------- lencana footer (komunitas dll.) ----------
const badgesHtml = (() => {
  const list = (site.badges || []).map((b) => ({ ...b, src: imgSrc(String(b.image || "").replace(/^\/?img\//, ""), "lencana footer") })).filter((b) => b.src);
  return list.length ? `<div class="footer-badges">${list.map((b) => {
    const img = `<img src="${b.src}" alt="${esc(b.alt || "")}" width="72" height="72" loading="lazy">`;
    return b.url ? `<a href="${esc(b.url)}" rel="noopener" target="_blank" title="${esc(b.alt || "")}">${img}</a>` : img;
  }).join("")}</div>` : "";
})();

// ---------- Trakteer (dukungan pembaca) ----------
const trakteerUrl = /^https:\/\/(www\.)?trakteer\.id\/[A-Za-z0-9_.-]+(\/tip)?\/?(\?.*)?$/.test(site.trakteerUrl || "") ? site.trakteerUrl : "";

// ---------- Threads ----------
const threadsHandle = (site.threads || "").match(/@[\w.]+/)?.[0] || "";
const threadsBadge = (x) => x.threadsUrl
  ? ` · <a class="threads-badge" href="${esc(x.threadsUrl)}" rel="noopener" target="_blank">🧵 Dibagikan di Threads</a>` : "";
const threadsBox = (x) => {
  if (!x.threadsUrl && !site.threads) return "";
  return `<aside class="threads-box">
  <div class="threads-icon" aria-hidden="true">🧵</div>
  <div class="threads-text">
    <h2>Diskusikan di Threads</h2>
    <p>${x.threadsUrl
      ? `Tulisan ini juga dibagikan di Threads. Punya pengalaman, pertanyaan, atau koreksi? Balas langsung di postingannya — saya baca dan jawab di sana.`
      : `Punya pengalaman atau pertanyaan soal topik ini? Ikuti ${esc(threadsHandle || "kami")} di Threads dan mulai diskusi di sana.`}</p>
  </div>
  <a class="btn btn-sm btn-threads" href="${esc(x.threadsUrl || site.threads)}" rel="noopener" target="_blank">${x.threadsUrl ? "Buka diskusi di Threads" : `Ikuti ${esc(threadsHandle || "di Threads")}`} ↗</a>
</aside>`;
};

// ---------- promo ----------
const activePromos = promos.filter((p) => !p.ended && !p.upcoming);
const promoFor = (r) => activePromos.filter((p) => promoMatches(p, r));
const promoForCat = (slug) => activePromos.filter((p) => p.category === slug || p.reviews.some((s) => reviews.find((r) => r.slug === s)?.category === slug));
const promoStatus = (p) => p.ended ? `Berakhir ${fmtDate(p.end)}`
  : p.upcoming ? `Mulai ${fmtDate(p.start)}`
  : !p.end ? (p.start ? `Sejak ${fmtDate(p.start)} · berlaku hingga diubah penerbit` : "Berlaku hingga diubah penerbit")
  : `Berlaku s.d. ${fmtDate(p.end)}${p.daysLeft <= 14 ? ` · <strong>sisa ${p.daysLeft === 0 ? "hari ini" : p.daysLeft + " hari"}</strong>` : ""}`;
const promoCard = (p, { full = false } = {}) => {
  const c = p.category ? cat(p.category) : null;
  const prods = p.reviews.map((s) => reviews.find((r) => r.slug === s)).filter(Boolean);
  return `<article class="promo-card${p.ended ? " is-ended" : ""}" id="promo-${esc(p.slug)}">
  <div class="promo-card-top"><span>${p.kind === "welcome" ? `<span class="chip chip-welcome">🎉 Welcome Bonus${p.eligibility ? ` · ${ELIGIBILITY[p.eligibility].short}` : ""}</span> ` : ""}${c ? `<span class="chip">${c.icon} ${esc(c.name)}</span>` : ""}</span><span class="promo-when">${promoStatus(p)}</span></div>
  <h3>${esc(p.title)}</h3>
  ${p.merchant ? `<p class="promo-merchant">📍 ${esc(p.merchant)}</p>` : ""}
  ${p.kind === "welcome" ? `<p class="promo-elig">${p.eligibility ? `👤 <strong>${ELIGIBILITY[p.eligibility].label}</strong>: ${ELIGIBILITY[p.eligibility].desc}.` : "👤 Kelayakan tidak disebutkan — cek syarat resmi."}${p.eligibilityNote ? `<br><small>${esc(p.eligibilityNote)}</small>` : ""}</p>` : ""}
  ${p.summary ? `<p>${inline(p.summary)}</p>` : ""}
  ${prods.length ? `<p class="promo-prods">Kartu/produk: ${prods.map((r) => `<a href="/review/${r.slug}/">${esc(r.product)}</a>`).join(", ")}</p>` : ""}
  ${p.code ? `<div class="promo-code"><span class="promo-label">${esc(p.codeLabel || "Kode promo")}</span><code>${esc(p.code)}</code><button type="button" class="promo-copy" data-copy="${esc(p.code)}">Salin</button></div>` : ""}
  ${full && p.body.length ? `<details><summary>Cara & syarat</summary><div class="prose">${md(p.body, p.slug)}</div></details>` : ""}
  <p class="promo-actions">${!full ? `<a class="btn btn-sm" href="/promo/#promo-${esc(p.slug)}">Lihat promo →</a>` : ""}${p.link ? `<a class="btn btn-sm ${p.affiliate ? "btn-buy" : "btn-ghost"}" href="${esc(p.link)}" rel="${p.affiliate ? "sponsored nofollow noopener" : "noopener"}" target="_blank">${esc(p.linkLabel || "Detail resmi")} ↗</a>` : ""}</p>${p.affiliate ? `<p class="promo-aff"><small>${esc(p.affiliateNote || "Link afiliasi — komisi tidak menambah harga untuk Anda.")}</small></p>` : ""}
</article>`;
};
const promoSection = (list, title = list.every((p) => p.kind === "welcome") ? "🎉 Welcome Bonus" : list.some((p) => p.kind === "welcome") ? "🎁 Promo & Welcome Bonus" : "🎁 Promo berlaku") => list.length
  ? list.length <= 2
    ? `<section class="promos-inline"><h2>${title}</h2><div class="promo-grid">${list.map((p) => promoCard(p)).join("")}</div></section>`
    : `<section class="promos-inline"><h2>${title} <span class="promo-count">${list.length}</span></h2>
      <ul class="promo-mini">${[...list].sort((a, b) => (a.kind === "welcome" ? 0 : a.asPro !== false ? 1 : 2) - (b.kind === "welcome" ? 0 : b.asPro !== false ? 1 : 2)).map((p) => `<li>
        <a href="/promo/#promo-${esc(p.slug)}"><span class="promo-mini-tag${p.kind === "welcome" ? " is-welcome" : ""}">${p.kind === "welcome" ? `🎉 Welcome Bonus${p.eligibility ? ` · ${ELIGIBILITY[p.eligibility].short}` : ""}` : "🎁 Promo"}</span>
        <strong>${esc(p.title)}</strong><small>${promoStatus(p)}</small></a></li>`).join("")}</ul>
      <p><a class="more" href="/promo/">Lihat detail & syarat semua promo →</a></p></section>`
  : "";
const tickerHtml = tickerItems.length ? (() => {
  const items = tickerItems.map((n) => `<li>${newsLink(n, `<time datetime="${n.date}">${shortDate(n.date)}</time> ${esc(n.title)}`)}</li>`).join("");
  const dur = Math.max(30, Math.round(tickerItems.reduce((t, n) => t + n.title.length + 10, 0) * 0.16));
  return `<div class="ticker" role="region" aria-label="Berita terkini">
  <div class="wrap ticker-row">
    <a class="ticker-label" href="/berita/">Terkini</a>
    <div class="ticker-viewport"><div class="ticker-track" style="--dur:${dur}s"><ul>${items}</ul><ul aria-hidden="true">${items.replace(/<a /g, '<a tabindex="-1" ')}</ul></div></div>
  </div>
</div>`;
})() : "";
const BUILD = Date.now().toString(36); // berubah setiap deploy → browser tidak memakai data lama
const groups = [...new Set(categories.map((c) => c.group))];
const sortedGuides = [...guides].sort(byDate);

async function out(path, html) {
  const file = join(OUT, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

// ---------- layout ----------
function layout({ title, description = site.description, path = "/", body, jsonld, noindex, image }) {
  const full = title ? `${title} | ${site.name}` : `${site.name} — ${site.tagline}`;
  const nav = categories.map((c) => `<a href="/kategori/${c.slug}/"${path.startsWith(`/kategori/${c.slug}`) ? ' aria-current="page"' : ""}>${c.name}</a>`).join("");
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site.url}${path}">
<link rel="alternate" type="application/rss+xml" title="Review ${esc(site.name)}" href="${site.url}/review/feed.xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
${image ? `<meta property="og:image" content="${image.startsWith("http") ? image : site.url + image}">\n<meta name="twitter:card" content="summary_large_image">` : ""}
<meta property="og:url" content="${site.url}${path}">
<meta name="theme-color" content="#264d38">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&display=swap">
${noindex ? '<meta name="robots" content="noindex">' : ""}
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css?v=${BUILD}">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ""}
</head>
<body id="top">
<a class="skip" href="#main">Lewati ke konten</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/">michael<span class="tld">asia</span></a>
    <form class="search" action="/cari/" role="search">
      <input type="search" name="q" placeholder="Cari review…" aria-label="Cari review">
    </form>
    <button class="menu-btn" aria-expanded="false" aria-controls="nav" aria-label="Menu">☰</button>
  </div>
  <nav id="nav" class="wrap nav"><a href="/review/"${path === "/review/" ? ' aria-current="page"' : ""}>⭐ Semua Review</a>${nav}${activePromos.length ? `<a href="/promo/"${path.startsWith("/promo") ? ' aria-current="page"' : ""}>🎁 Promo</a>` : ""}<a href="/bandingkan/"${path.startsWith("/bandingkan") ? ' aria-current="page"' : ""}>⚖️ Bandingkan</a>${earnCards.length ? `<a href="/kalkulator/"${path.startsWith("/kalkulator") ? ' aria-current="page"' : ""}>🧮 Kalkulator</a>` : ""}<a href="/rekomendasi/"${path.startsWith("/rekomendasi") ? ' aria-current="page"' : ""}>💡 Rekomendasi</a></nav>
</header>
${tickerHtml}
<main id="main">
${body}
</main>
<div id="cmp-tray" class="cmp-tray" hidden></div>
<footer class="site-footer">
  <a class="to-top" href="#top" aria-label="Kembali ke atas" title="Kembali ke atas"><span aria-hidden="true">↑</span></a>
  <div class="wrap footer-grid">
    <div>
      <a class="logo" href="/">michael<span class="tld">asia</span></a>
      <p>${esc(site.tagline)}</p>
      ${badgesHtml}
    </div>
    ${groups.map((g) => `<div>
      <h3>${esc(g)}</h3>
      ${categories.filter((c) => c.group === g).map((c) => `<a href="/kategori/${c.slug}/">${c.name}</a>`).join("")}
    </div>`).join("")}
    <div>
      <h3>Michael.asia</h3>
      <a href="/bandingkan/">Bandingkan produk</a><a href="/kalkulator/">Kalkulator poin</a><a href="/rekomendasi/">Rekomendasi kartu</a><a href="/saham/">Skrining saham</a><a href="/kalender-libur-bursa/">Kalender libur bursa</a><a href="/kalender-dividen/2026/">Kalender dividen</a><a href="/saham/ipo/">Saham IPO</a><a href="/saham/syariah/">Daftar saham syariah Indonesia</a><a href="/saham/bei/">Daftar saham Indonesia</a><a href="/saham/sekuritas/">Daftar sekuritas</a><a href="/saham/delisting/">Saham delisting</a>${promos.length ? `<a href="/promo/">Promo</a>` : ""}${news.length ? `<a href="/berita/">Berita terkini</a>` : ""}<a href="/rss/">RSS review</a>${pages.filter((pg) => pg.showInFooter).map((pg) => `<a href="/${pg.slug}/">${esc(pg.footerLabel || pg.title)}</a>`).join("")}${site.email ? `<a href="mailto:${esc(site.email)}">Kontak</a>` : ""}${site.threads ? `<a href="${esc(site.threads)}" rel="noopener me" target="_blank">Threads ${esc(threadsHandle)}</a>` : ""}
    </div>
  </div>
  <div class="wrap fine">© ${YEAR} ${esc(site.name)}. Konten bersifat informasi, bukan nasihat keuangan.${counterUrl ? `<span class="site-total" data-views-total hidden> · 👁 <span></span> kunjungan</span>` : ""}</div>
</footer>
<script>window.MA_BUILD = "${BUILD}";${counterUrl ? ` window.MA_COUNTER = "${counterUrl}"; window.MA_COUNT_HIT = ${noindex ? "false" : "true"};` : ""}</script>
<script src="/assets/app.js?v=${BUILD}" defer></script>
</body>
</html>`;
}

// ---------- komponen ----------
const cmpBtn = (r, cls = "") =>
  `<button type="button" class="cmp-btn ${cls}" data-slug="${r.slug}" data-cat="${r.category}" data-name="${esc(r.product)}" aria-pressed="false">+ Bandingkan</button>`;
const sampleBadge = (r) => (r.sample ? `<span class="badge badge-sample" title="Konten contoh — ganti dengan review asli">Contoh</span>` : "");
const card = (r) => {
  const c = cat(r.category);
  return `<article class="card" data-cat="${r.category}" data-date="${lastDate(r)}" data-name="${esc(r.product.toLowerCase())}" data-sample="${r.sample ? 1 : 0}">
  <a class="card-link" href="/review/${r.slug}/">
    ${(() => { const src = imgSrc(r.image, r.slug); return src ? `<div class="card-img"><img src="${src}" alt="" loading="lazy" decoding="async"></div>` : ""; })()}
    <div class="card-top"><span class="chip">${c.icon} ${c.name}</span>${sampleBadge(r)}${updBadge(r)}</div>
    <h3>${esc(r.title)}</h3>
    <p>${esc(r.summary)}</p>
    <div class="card-meta"><span class="price">${esc(r.price)}</span></div>
  </a>
  ${cmpBtn(r)}
</article>`;
};
const guideCard = (g) => `<article class="card card-guide">
  <a class="card-link" href="/panduan/${g.slug}/">
    <div class="card-top"><span class="chip">📘 Panduan · ${cat(g.category).name}</span>${updBadge(g)}</div>
    <h3>${esc(g.title)}</h3>
    <p>${esc(g.summary)}</p>
    <div class="card-meta"><time datetime="${g.date}">${fmtDate(g.date)}</time></div>
  </a>
</article>`;
const isFinance = (slug) => cat(slug).group === "Keuangan";
const isAffiliate = (slug) => !!cat(slug)?.affiliate;
// Kotak promo/referral per kategori (diatur di admin → Pengaturan → Kategori)
// Kontak marketing per kategori (admin → Pengaturan → Kategori → Kontak marketing)
const waNumber = (v = "") => {
  let n = String(v).replace(/[^\d+]/g, "").replace(/^\+/, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  if (n.startsWith("8")) n = "62" + n;
  return /^62\d{8,13}$/.test(n) ? n : "";
};
// Relevansi marketing untuk sebuah review:
//  1) kolom "Tampil di review" diisi → hanya review yang dipilih
//  2) kolom bank diisi → review yang nama produk/judulnya memuat nama bank itu
//  3) keduanya kosong → marketing umum, tampil di semua review kategori ini
const reEsc = (t) => String(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const relevantTo = (k, r) => {
  const picked = (k.reviews || []).filter(Boolean);
  if (picked.length) return picked.includes(r.slug);
  if (k.company) return new RegExp(`(^|[^\\p{L}\\p{N}])${reEsc(k.company.trim())}($|[^\\p{L}\\p{N}])`, "iu").test(`${r.product} ${r.title}`);
  return true;
};
const contactBox = (slug, review = null) => {
  const c = cat(slug);
  const product = review ? review.product : "";
  const all = (c?.contacts || []).filter((k) => k && k.name && waNumber(k.whatsapp));
  const list = review ? all.filter((k) => relevantTo(k, review)) : all;
  if (!list.length) return "";
  const rank = (k) => (review && k.company && relevantTo({ company: k.company }, review) ? 0 : 1);
  const sorted = [...list].sort((a, b) => rank(a) - rank(b));
  const msg = (k) => {
    const what = `${c.name.toLowerCase()}${k.company ? ` ${k.company}` : ""}`;
    return product
      ? `Halo ${k.name}, saya membaca review ${product} di ${site.name}. Saya ingin bertanya tentang pengajuan ${rank(k) === 0 ? product : what}.`
      : `Halo ${k.name}, saya dari ${site.name}. Saya ingin bertanya tentang pengajuan ${what}.`;
  };
  return `<section class="contacts" id="kontak">
  <h2>${esc(c.contactsTitle || "Hubungi marketing")}</h2>
  <div class="contact-grid">${sorted.map((k) => `
    <div class="contact">
      <div class="contact-avatar" aria-hidden="true">${esc(String(k.name).trim()[0].toUpperCase())}</div>
      <div class="contact-info">
        <strong>${esc(k.name)}</strong>
        <span>${[k.company, k.area].filter(Boolean).map(esc).join(" · ")}</span>
        ${k.note ? `<small>${esc(k.note)}</small>` : ""}
      </div>
      <a class="btn btn-sm btn-wa" href="https://wa.me/${waNumber(k.whatsapp)}?text=${encodeURIComponent(msg(k))}" rel="nofollow noopener" target="_blank">WhatsApp</a>
    </div>`).join("")}
  </div>
  <p class="contacts-disc">Marketing di atas bukan karyawan ${esc(site.name)}. Pengajuan kartu kredit resmi <strong>tidak dipungut biaya</strong>, dan jangan pernah memberikan kode OTP, PIN, atau CVV kepada siapa pun.</p>
</section>`;
};
const promoBox = (slug) => {
  const c = cat(slug);
  if (!c || !(c.promoText || c.promoCode)) return "";
  return `<aside class="promo">
  ${c.promoTitle ? `<h2>${esc(c.promoTitle)}</h2>` : ""}
  ${c.promoText ? `<p>${inline(c.promoText)}</p>` : ""}
  ${c.promoCode ? `<div class="promo-code"><span class="promo-label">${esc(c.promoLabel || "Kode referral")}</span><code>${esc(c.promoCode)}</code><button type="button" class="promo-copy" data-copy="${esc(c.promoCode)}">Salin</button></div>` : ""}
  ${c.promoUrl ? `<p><a class="btn btn-sm" href="${esc(c.promoUrl)}" rel="sponsored noopener" target="_blank">${esc(c.promoButton || "Kunjungi")} ↗</a></p>` : ""}
  <p class="promo-disc">Ini adalah kode/link referral: jika Anda mendaftar dengannya, ${esc(site.name)} dapat menerima bonus dari penyedia. Bukan rekomendasi untuk membeli produk tertentu.</p>
</aside>`;
};
const affiliateNote = `<aside class="note note-aff"><strong>Pengungkapan:</strong> halaman ini memuat link afiliasi. Jika Anda membeli lewat link tersebut, ${esc(site.name)} bisa mendapat komisi tanpa biaya tambahan untuk Anda. Penilaian tetap independen.</aside>`;
const buyBtn = (r) => r.buyUrl ? `<a class="btn btn-buy" href="${esc(r.buyUrl)}" rel="sponsored nofollow noopener" target="_blank">${esc(r.buyLabel || "Beli sekarang")} ↗</a>` : "";
const financeNote = `<aside class="note"><strong>Penting:</strong> informasi ini bersifat edukasi dan bukan rekomendasi untuk membeli produk keuangan tertentu. Biaya, bunga, dan syarat dapat berubah; selalu cek dokumen resmi (RIPLAY, prospektus, fund fact sheet) dan pastikan produk diawasi OJK. Kinerja masa lalu tidak menjamin kinerja masa depan.</aside>`;

// ---------- halaman ----------
function homePage() {
  const catTiles = categories.map((c) => {
    const n = reviews.filter((r) => r.category === c.slug).length;
    return `<a class="tile" href="/kategori/${c.slug}/"><span class="tile-icon">${c.icon}</span><span class="tile-name">${c.name}</span><span class="tile-count">${n} review</span></a>`;
  }).join("");
  return layout({
    path: "/",
    jsonld: { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.url,
      potentialAction: { "@type": "SearchAction", target: `${site.url}/cari/?q={q}`, "query-input": "required name=q" } },
    body: `
<section class="hero">
  <div class="wrap${trakteerUrl ? " hero-with-aside" : ""}">
    <div class="hero-main">
    <p class="eyebrow">Review independen untuk pembaca Indonesia</p>
    <h1>Pilih produk yang tepat, tanpa bingung.</h1>
    <p class="lead">${esc(site.description)}</p>
    <form class="hero-search" action="/cari/" role="search">
      <input type="search" name="q" placeholder="Contoh: kartu kredit cashback, router mesh…" aria-label="Cari">
      <button type="submit">Cari</button>
    </form>
    </div>
    ${trakteerUrl ? `<aside class="support-card" aria-label="Dukung ${esc(site.name)}">
      <div class="support-icon" aria-hidden="true">☕</div>
      <h2>Suka dengan review di sini?</h2>
      <p>Semua review ${esc(site.name)} gratis dan independen. Dukung penulis dengan mentraktir secangkir kopi.</p>
      <a class="btn support-btn" href="${esc(trakteerUrl)}" rel="noopener" target="_blank">Traktir di Trakteer ↗</a>
      <small>Bisa pakai QRIS, e-wallet, dan transfer bank.</small>
    </aside>` : ""}
  </div>
</section>
<section class="wrap section">
  <h2 class="section-title">Kategori</h2>
  <div class="tiles">${catTiles}</div>
</section>
${activePromos.length ? `<section class="wrap section">
  <div class="section-head"><h2 class="section-title">🎁 Promo berlaku</h2><a class="more" href="/promo/">Semua promo →</a></div>
  <div class="promo-grid">${[...activePromos].sort((a, b) => b.featured - a.featured).slice(0, 3).map((p) => promoCard(p)).join("")}</div>
</section>` : ""}
<section class="wrap section">
  <div class="section-head"><h2 class="section-title">Review terbaru & diperbarui</h2><a class="more" href="/review/">Semua review (${reviews.length}) →</a></div>
  <div class="grid">${sortedReviews.slice(0, 6).map(card).join("")}</div>
</section>
<section class="wrap section">
  <div class="section-head"><h2 class="section-title">Panduan</h2><a class="more" href="/panduan/">Semua panduan →</a></div>
  <div class="grid">${sortedGuides.slice(0, 3).map(guideCard).join("")}</div>
</section>
<section class="wrap section">
  <div class="method">
    <h2>Cara kami mereview</h2>
    <ol>
      <li><strong>Riset & pakai langsung.</strong> Produk teknologi diuji dalam pemakaian harian; produk keuangan dibandingkan dari dokumen resmi.</li>
      <li><strong>Nilai dengan kriteria yang sama.</strong> Setiap kategori punya tabel spesifikasi yang konsisten agar mudah dibandingkan.</li>
      <li><strong>Tulis kelebihan <em>dan</em> kekurangan.</strong> Tidak ada produk yang sempurna — kami sebutkan keduanya.</li>
    </ol>
  </div>
</section>`,
  });
}

function categoryPage(c) {
  const list = sortedReviews.filter((r) => r.category === c.slug);
  const gl = sortedGuides.filter((g) => g.category === c.slug);
  const keys = [...new Set(list.flatMap((r) => Object.keys(r.specs)))];
  const table = list.length > 1 ? `
<section class="section">
  <div class="section-head"><h2 class="section-title">Tabel perbandingan</h2><a class="btn btn-sm" href="/bandingkan/?p=${list.slice(0, 4).map((r) => r.slug).join(",")}">Bandingkan berdampingan →</a></div>
  <div class="table-scroll"><table class="compare">
    <thead><tr><th scope="col">Produk</th>${keys.map((k) => `<th scope="col">${esc(k)}</th>`).join("")}</tr></thead>
    <tbody>${list.map((r) => `<tr><th scope="row"><a href="/review/${r.slug}/">${esc(r.product)}</a></th>${keys.map((k) => `<td>${esc(r.specs[k] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>
</section>` : "";
  return layout({
    title: `Review ${c.name} Terbaik ${YEAR}`,
    description: c.intro,
    path: `/kategori/${c.slug}/`,
    body: `
<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>${c.name}</span></nav>
  <header class="page-head">
    <h1>${c.icon} ${c.name}</h1>
    <p class="lead">${esc(c.intro)}</p>
  </header>
  ${c.slug === "saham" ? `<nav class="hub" aria-label="Alat saham">
    <a class="hub-w" href="/kalender-libur-bursa/"><strong>🗓️ Kalender libur bursa 2026 & 2027</strong><span>Tanggal BEI tidak membuka perdagangan saham</span></a>
    <a class="hub-y" href="/kalender-dividen/2026/"><strong>📅 Kalender dividen 2026</strong><span>Jadwal dividen semua emiten BEI, per cum date</span></a>
    <a class="hub-w" href="/saham/bei/"><strong>🇮🇩 Daftar saham Indonesia</strong><span>Semua emiten BEI, kapitalisasi pasar, dan papan</span></a>
    <a class="hub-g" href="/saham/syariah/"><strong>🕌 Daftar saham syariah Indonesia</strong><span>Cek status syariah semua saham BEI</span></a>
    <a class="hub-w" href="/saham/ipo/"><strong>🚀 Saham IPO sejak e-IPO</strong><span>Harga IPO dan kinerjanya sekarang</span></a>
    <a class="hub-p" href="/saham/"><strong>📊 Skrining saham</strong><span>JII70, JII, LQ45, IDX30, IDX80, dan indeks lain</span></a>
    <a class="hub-w" href="/saham/sekuritas/"><strong>🏦 Daftar sekuritas di Indonesia</strong><span>Anggota Bursa, kode broker, dan aplikasinya</span></a>
    <a class="hub-a" href="/saham/delisting/"><strong><img class="ico-logo" src="/assets/delisting.svg" alt="" width="24" height="24">Riwayat saham delisting</strong><span>Emiten yang sudah keluar dari BEI dan alasannya</span></a>
  </nav>` : ""}
  ${c.slug === "kartu-kredit" ? `<div class="rec-cta"><p>💡 <strong>Bingung pilih kartu?</strong> Ketik kebutuhan Anda, kami carikan yang paling cocok.</p><a class="btn btn-sm" href="/rekomendasi/">Cari rekomendasi →</a></div>` : ""}
  ${promoBox(c.slug)}
  ${contactBox(c.slug)}
  ${promoSection(promoForCat(c.slug))}
  ${isFinance(c.slug) ? financeNote : ""}${isAffiliate(c.slug) ? affiliateNote : ""}
  ${table}
  <section class="section">
    <h2 class="section-title">Semua review ${c.name.toLowerCase()}</h2>
    ${list.length ? `<div class="grid">${list.map(card).join("")}</div>` : `<p class="empty">Belum ada review di kategori ini.</p>`}
  </section>
  ${gl.length ? `<section class="section"><h2 class="section-title">Panduan</h2><div class="grid">${gl.map(guideCard).join("")}</div></section>` : ""}
</div>`,
  });
}

function reviewPage(r) {
  const c = cat(r.category);
  const related = sortedReviews.filter((x) => x.category === r.category && x.slug !== r.slug).slice(0, 3);
  const jsonld = r.sample ? null : {
    "@context": "https://schema.org", "@type": "Review",
    itemReviewed: { "@type": "Product", name: r.product },
    author: { "@type": "Person", name: site.author },
    datePublished: r.date, ...(r.updated ? { dateModified: r.updated } : {}), name: r.title, reviewBody: r.summary,
  };
  return layout({
    title: r.title, description: r.summary, path: `/review/${r.slug}/`, jsonld, image: imgSrc(r.image, r.slug),
    body: `
<article class="wrap article">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/review/">Review</a> › <a href="/kategori/${c.slug}/">${c.name}</a> › <span>${esc(r.product)}</span></nav>
  ${r.sample ? `<div class="note note-sample">Ini <strong>konten contoh</strong> dengan produk fiktif. Edit atau hapus lewat <a href="/admin/">halaman admin</a>.</div>` : ""}
  <header class="article-head">
    <span class="chip">${c.icon} ${c.name}</span>
    <h1>${esc(r.title)}</h1>
    <p class="byline">Oleh ${esc(site.author)} · <time datetime="${r.date}">${fmtDate(r.date)}</time>${updByline(r)}${threadsBadge(r)}${viewsBadge(`/review/${r.slug}/`)}</p>
  </header>
  ${updBanner(r)}
  ${r.image ? figure(r.image, r.imageCaption, r.slug, "fig-hero") : ""}
  <div class="scorebox">
    <div class="scorebox-info">
      <p class="product-name">${esc(r.product)}</p>
      <p class="price">${esc(r.price)}</p>
      <p>${esc(r.summary)}</p>
      <div class="buy-row">${buyBtn(r)}${cmpBtn(r, "cmp-btn-lg")}${r.earn ? `<a class="cmp-btn cmp-btn-lg calc-link" href="/kalkulator/?kartu=${r.slug}">🧮 Hitung poin</a>` : ""}</div>
    </div>
  </div>
  ${promoSection(promoFor(r))}
  <div class="proscons">
    <div class="pros"><h2>👍 Kelebihan</h2><ul>${r.pros.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
    <div class="cons"><h2>👎 Kekurangan</h2><ul>${r.cons.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
  </div>
  <div class="prose">${md(r.body, r.slug)}</div>
  ${updatesSection(r)}
  ${r.gallery?.length ? `<section class="gallery"><h2>Galeri</h2><div class="gallery-grid">${r.gallery.map(([f, cap]) => figure(f, cap, r.slug)).join("")}</div></section>` : ""}
  <section class="specs">
    <h2>Spesifikasi & detail</h2>
    <table><tbody>${Object.entries(r.specs).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
  </section>
  <section class="verdict"><h2>Kesimpulan</h2><p>${esc(r.verdict)}</p>${r.buyUrl ? `<p>${buyBtn(r)}</p>` : ""}</section>
  ${threadsBox(r)}
  ${trakteerUrl ? `<aside class="support-inline">
    <div class="support-icon" aria-hidden="true">☕</div>
    <div class="support-text"><h2>Review ini membantu?</h2>
      <p>${esc(site.name)} gratis dan independen. Kalau review ini berguna, Anda bisa mentraktir penulis lewat Trakteer.</p></div>
    <a class="btn btn-sm support-btn" href="${esc(trakteerUrl)}" rel="noopener" target="_blank">Traktir di Trakteer ↗</a>
  </aside>` : ""}
  ${r.sources?.length ? `<section class="sources"><h2>Sumber</h2>${r.checked ? `<p class="muted">Data dicek per ${esc(r.checked)}. Biaya dan fasilitas dapat berubah — selalu cek situs resmi penerbit.</p>` : ""}<ul>${r.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="nofollow noopener" target="_blank">${esc(t)}</a></li>`).join("")}</ul></section>` : ""}
  ${promoBox(r.category)}
  ${contactBox(r.category, r)}
  ${isFinance(r.category) ? financeNote : ""}${isAffiliate(r.category) || r.buyUrl ? affiliateNote : ""}
</article>
${related.length ? `<section class="wrap section"><h2 class="section-title">Review ${c.name.toLowerCase()} lainnya</h2><div class="grid">${related.map(card).join("")}</div></section>` : ""}`,
  });
}

function guidePage(g) {
  const c = cat(g.category);
  return layout({
    title: g.title, description: g.summary, path: `/panduan/${g.slug}/`,
    body: `
<article class="wrap article">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/panduan/">Panduan</a> › <a href="/kategori/${c.slug}/">${c.name}</a></nav>
  <header class="article-head">
    <span class="chip">📘 Panduan · ${c.name}</span>
    <h1>${esc(g.title)}</h1>
    <p class="byline">Oleh ${esc(site.author)} · <time datetime="${g.date}">${fmtDate(g.date)}</time>${updByline(g)}${threadsBadge(g)}${viewsBadge(`/panduan/${g.slug}/`)}</p>
  </header>
  ${updBanner(g, true)}
  <p class="lead">${esc(g.summary)}</p>
  <div class="prose">${md(g.body, g.slug)}</div>
  ${updatesSection(g, true)}
  ${threadsBox(g)}
  ${promoBox(g.category)}
  ${isFinance(g.category) ? financeNote : ""}${isAffiliate(g.category) ? affiliateNote : ""}
  <p><a class="btn" href="/kategori/${c.slug}/">Lihat semua review ${c.name.toLowerCase()} →</a></p>
</article>`,
  });
}

const simplePage = (path, title, html, extra = {}) =>
  layout({ title, path, ...extra, body: `<article class="wrap article"><header class="article-head"><h1>${title}</h1></header><div class="prose">${html}</div></article>` });

// ---------- build ----------
await rm(OUT, { recursive: true, force: true });
await cp(join(ROOT, "assets"), join(OUT, "assets"), { recursive: true });
if (imgFiles.size) await cp(IMG_DIR, join(OUT, "img"), { recursive: true, filter: (f) => !f.endsWith(".gitkeep") });

await out("index.html", homePage());
for (const c of categories) await out(`kategori/${c.slug}/index.html`, categoryPage(c));
for (const r of reviews) await out(`review/${r.slug}/index.html`, reviewPage(r));
// Alamat lama (oldSlugs) → halaman pengalih ke alamat baru, agar link lama tetap berfungsi
for (const r of reviews) for (const old of (r.oldSlugs || []).filter((o) => o && o !== r.slug)) {
  const to = `${site.url}/review/${r.slug}/`;
  await out(`review/${old}/index.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8">
<title>${esc(r.title)}</title><link rel="canonical" href="${to}"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0; url=/review/${r.slug}/"><script>location.replace("/review/${r.slug}/" + location.search + location.hash)</script>
</head><body><p>Halaman ini pindah ke <a href="/review/${r.slug}/">${esc(r.product)}</a>.</p></body></html>`);
}
for (const g of guides) await out(`panduan/${g.slug}/index.html`, guidePage(g));

// ---------- indeks review & panduan ----------
const realCount = reviews.filter((r) => !r.sample).length;
await out("review/index.html", layout({
  title: "Semua Review Produk",
  description: `Kumpulan ${reviews.length} review produk di ${site.name}: ${categories.map((c) => c.name.toLowerCase()).join(", ")}.`,
  path: "/review/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Review</span></nav>
  <header class="page-head">
    <h1>⭐ Semua review <a class="rss-link" href="/rss/" title="Langganan RSS review">RSS</a></h1>
    <p class="lead">${reviews.length} review dari ${categories.length} kategori. Saring berdasarkan kategori atau urutkan sesuai kebutuhan Anda.</p>
  </header>
  <div class="rv-tools" id="rv-tools">
    <div class="rv-chips" role="group" aria-label="Filter kategori">
      <button type="button" class="rv-chip" data-f="" aria-pressed="true">Semua <span>${reviews.length}</span></button>
      ${categories.map((c) => { const n = reviews.filter((r) => r.category === c.slug).length; return n ? `<button type="button" class="rv-chip" data-f="${c.slug}" aria-pressed="false">${c.icon} ${c.name} <span>${n}</span></button>` : ""; }).join("")}
    </div>
    <div class="rv-right">
      ${realCount && realCount < reviews.length ? `<label class="cmp-toggle"><input type="checkbox" id="rv-real"> Sembunyikan contoh</label>` : ""}
      <label class="rv-sort">Urutkan
        <select id="rv-sort">
          <option value="date">Terbaru / diperbarui</option>
          <option value="name">Nama A–Z</option>
        </select>
      </label>
    </div>
  </div>
  <p id="rv-count" class="muted" aria-live="polite"></p>
  <div class="grid" id="rv-grid">${sortedReviews.map(card).join("")}</div>
  <p id="rv-empty" class="empty" hidden>Tidak ada review yang cocok.</p>
</div>`,
}));

await out("panduan/index.html", layout({
  title: "Panduan",
  description: `Panduan praktis seputar kartu kredit, investasi, dan teknologi dari ${site.name}.`,
  path: "/panduan/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Panduan</span></nav>
  <header class="page-head"><h1>📘 Panduan</h1><p class="lead">Tips dan penjelasan sederhana sebelum Anda memilih produk.</p></header>
  <div class="grid">${sortedGuides.map(guideCard).join("")}</div>
</div>`,
}));

for (const pg of pages) {
  await out(`${pg.slug}/index.html`, simplePage(`/${pg.slug}/`, esc(pg.title), md(pg.body, pg.slug), { ...(pg.image ? { image: "/img/" + String(pg.image).replace(/^\/?img\//, "") } : {}), ...(pg.description ? { description: pg.description } : {}) }));
}

await out("kalkulator.json", JSON.stringify(earnCards.map((r) => ({
  slug: r.slug, name: r.product, unit: r.earn.unit, valueRp: r.earn.valueRp ?? null, fee: Number(r.earn.fee) || 0,
  milesPerUnit: Number(r.earn.milesPerUnit) || 0, monthlyCap: Number(r.earn.monthlyCap) || 0, supplementaryCap: Number(r.earn.supplementaryCap) || 0,
  minTx: { online: Number(r.earn.minTx?.online) || 0, offline: Number(r.earn.minTx?.offline) || 0 },
  note: r.earn.note || "", rates: r.earn.rates, sample: !!r.sample,
}))));
// ---------- Skrining saham: JII70 & LQ45 (harga & dividen langsung dari Yahoo Finance) ----------
// Konstituen: content/data/jii70.json & content/data/lq45.json (perbarui saat BEI mengumumkan evaluasi indeks).
// Harga & dividen diambil saat build; jika Yahoo gagal, pakai snapshot content/data/*-snapshot.json.
const yahoo = async (code) => {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${code}.JK?range=2y&interval=1mo&events=div`, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const res = (await r.json()).chart.result[0], m = res.meta;
  return { price: m.regularMarketPrice, time: m.regularMarketTime, divs: Object.values(res.events?.dividends || {}).map((v) => ({ t: v.date, amt: v.amount })).sort((a, b) => a.t - b.t) };
};
const fmtTs = (t) => new Date(t * 1000).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\./g, ":").replace(",", "") + " WIB";
const fmtDay = (t) => new Date(t * 1000).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric" });
const allQuotes = {}, memberOf = {}, nameOf = {};
// Nama populer / nama lama emiten agar mudah dicari (kalender & skrining)
const STOCK_ALIAS = { ADRO: "Adaro Energy", AADI: "Adaro", ADMR: "Adaro", TLKM: "Telkom", BBRI: "BRI", BMRI: "Mandiri", BBNI: "BNI", BBTN: "BTN", BBCA: "BCA", BRIS: "BSI Bank Syariah Indonesia",
  PGAS: "PGN", PTBA: "Bukit Asam", ANTM: "Antam Aneka Tambang", INCO: "Vale Inco", MDKA: "Merdeka", UNVR: "Unilever", ICBP: "Indomie", INDF: "Indofood", KLBF: "Kalbe", ASII: "Astra",
  AMRT: "Alfamart", MIDI: "Alfamidi", EXCL: "XL Axiata XLSmart", ISAT: "Indosat", HMSP: "Sampoerna", SMGR: "Semen Indonesia Semen Gresik", GOTO: "Gojek Tokopedia", BUKA: "Bukalapak",
  BREN: "Barito Renewables", TPIA: "Chandra Asri", CPIN: "Charoen Pokphand", JPFA: "Japfa", MAPI: "MAP Mitra Adiperkasa", ACES: "Ace Hardware Azko", ERAA: "Erajaya", PGEO: "Pertamina Geothermal",
  MTEL: "Mitratel", TOWR: "Protelindo Sarana Menara", AKRA: "AKR", ITMG: "Indo Tambangraya", UNTR: "United Tractors", BRPT: "Barito", ARTO: "Bank Jago", BBYB: "Bank Neo Commerce", BNGA: "CIMB Niaga",
  NISP: "OCBC", BDMN: "Danamon", PNBN: "Panin", MEGA: "Bank Mega", BJBR: "BJB", BJTM: "Bank Jatim", SIDO: "Sido Muncul Tolak Angin", MYOR: "Mayora", CMRY: "Cimory", ULTJ: "Ultra Jaya",
  EMTK: "Emtek", SCMA: "SCTV Indosiar", MNCN: "MNC RCTI", WIKA: "Wijaya Karya", PTPP: "PP Pembangunan Perumahan", JSMR: "Jasa Marga", SMRA: "Summarecon", BSDE: "BSD Sinar Mas Land", CTRA: "Ciputra",
  PWON: "Pakuwon", MIKA: "Mitra Keluarga", HEAL: "Hermina", SILO: "Siloam", ESSA: "ESSA", MEDC: "Medco", ELSA: "Elnusa", AALI: "Astra Agro", LSIP: "London Sumatra Lonsum", INKP: "Indah Kiat", TKIM: "Tjiwi Kimia" };
const loadIndex = async (name) => {
  const idx = JSON.parse(await readFile(join(ROOT, "content", "data", `${name}.json`), "utf8"));
  let snap = {};
  try { snap = JSON.parse(await readFile(join(ROOT, "content", "data", `${name}-snapshot.json`), "utf8")); } catch {}
  const quotes = {}; let live = 0;
  for (let i = 0; i < idx.items.length; i += 8) {
    await Promise.all(idx.items.slice(i, i + 8).map(async ({ code }) => {
      try { quotes[code] = await yahoo(code); live++; } catch { if (snap[code]) quotes[code] = snap[code]; }
    }));
  }
  if (live < idx.items.length) console.warn(`⚠ Yahoo Finance: ${live}/${idx.items.length} saham ${idx.name} terambil langsung — sisanya memakai data cadangan.`);
  const items = idx.items.map(({ code, name, sector, cat }) => {
    const q = quotes[code] || {};
    allQuotes[code] = q; (memberOf[code] ||= new Set()).add(idx.name); nameOf[code] ||= { name, sector };
    return shItem(code, name, sector, cat, q);
  }).filter((x) => x.price);
  const t = Math.max(0, ...items.map((x) => x.t));
  return { ...idx, items, updated: t ? fmtTs(t) : "" };
};
// Satu baris data skrining dari kuotasi Yahoo (harga, lot, yield 12 bulan, dividen terakhir).
function shItem(code, name, sector, cat, q = {}) {
    const yearAgo = Date.now() / 1000 - 365 * 86400;
    const price = Number(q.price) || 0, divs = (q.divs || []).filter((d) => d.t >= yearAgo);
    const ttm = divs.reduce((a, d) => a + (Number(d.amt) || 0), 0);
    const last = divs[divs.length - 1];
    return { code, name, sector, cat: cat || "", alias: STOCK_ALIAS[code] || "", lot: price * 100, price,
      yld: price && ttm ? Math.round((ttm / price) * 10000) / 100 : 0,
      div: last ? `Rp ${Number(last.amt).toLocaleString("id-ID", { maximumFractionDigits: 2 })} (${fmtDay(last.t)})${divs.length > 1 ? ` · total 12 bln Rp ${ttm.toLocaleString("id-ID", { maximumFractionDigits: 2 })}` : ""}` : "",
      logo: `https://assets.stockbit.com/logos/companies/${code}.png`, t: q.time || 0 };
}
const jii70 = await loadIndex("jii70");
const sahamData = jii70.items, sahamUpdated = jii70.updated;
await out("saham.json", JSON.stringify({ updated: sahamUpdated, yldLabel: "Yield 12 bln", items: sahamData }));
if (sahamData.length) await out("saham/index.html", layout({
  title: "Skrining Saham Syariah JII70",
  description: `Cari dan bandingkan ${sahamData.length} saham syariah Jakarta Islamic Index 70: filter sektor, kategori, harga per lot, dan yield dividen 12 bulan.`,
  path: "/saham/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Skrining JII70</span></nav>
  <header class="page-head"><h1>📊 Skrining saham syariah JII70</h1>
    <p class="lead">Cari emiten syariah likuid dari ${sahamData.length} konstituen Jakarta Islamic Index 70 — saring berdasarkan sektor, kategori, harga per lot, dan yield dividen 12 bulan.</p></header>
  ${sahamTabs("jii")}
  ${jii70.provisional ? `<p class="sh-prov">⚠️ ${esc(jii70.provisional)}</p>` : ""}
  ${sahamForm(sahamData, "Kategori", "/saham.json")}
  <p class="sh-info"><span id="sh-count">${sahamData.length} emiten</span>${sahamUpdated ? ` · Harga per ${esc(sahamUpdated)}` : ""}</p>
  <div id="sh-grid" class="sh-grid"></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> harga dan dividen dari Yahoo Finance, bersifat informasi dan bisa tertunda — bukan rekomendasi membeli atau menjual saham. Yield dividen dihitung dari total dividen 12 bulan terakhir dibagi harga saat ini. Kategori Blue Chip/Growth/Dividend adalah klasifikasi dari saham.info. Lakukan analisis sendiri sebelum berinvestasi.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>`,
}));
const lq45 = await loadIndex("lq45");
function sahamForm(data, catLabel, src, opt = {}) { return `<form id="sh-form" class="sh-form" autocomplete="off" data-src="${src}">
    <label><span>Cari</span><input type="search" name="q" placeholder="Kode atau nama, mis. TLKM atau BBCA BBRI"></label>
    <label><span>Sektor</span><select name="sector"><option value="">Semua sektor</option>${[...new Set(data.map((x) => x.sector))].sort().map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>
    <label><span>${catLabel}</span><select name="cat"><option value="">Semua</option>${[...new Set(data.map((x) => x.cat))].sort().map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>
    ${opt.board ? `<label><span>Papan pencatatan</span><select name="board"><option value="">Semua papan</option>${[...new Set(data.map((x) => x.board).filter(Boolean))].sort().map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>` : ""}
    <label><span>Maks. harga per lot</span><select name="lot"><option value="">Semua</option><option value="150000">Di bawah Rp150 ribu</option><option value="500000">Di bawah Rp500 ribu</option><option value="1500000">Di bawah Rp1,5 juta</option></select></label>
    <label><span>Urutkan</span><select name="sort">${opt.mcap ? `<option value="mcap">Kapitalisasi pasar terbesar</option><option value="new">Listing terbaru</option><option value="old">Listing terlama</option>` : ""}<option value="yld">Yield dividen tertinggi</option><option value="lot">Harga per lot termurah</option><option value="code">Kode A–Z</option></select></label>
    <button type="reset" class="btn btn-sm btn-ghost">Reset</button>
  </form>`; }
function sahamTabs(active) { return `<nav class="sh-tabs" aria-label="Pilih indeks">${[["jii", "/saham/", "JII70 🕌"], ["jii30", "/saham/jii/", "JII 🕌"], ["syariah", "/saham/syariah/", "Semua syariah 🕌"], ["bei", "/saham/bei/", "Semua saham BEI"], ["idx30", "/saham/idx30/", "IDX30"], ["lq45", "/saham/lq45/", "LQ45"], ["idx80", "/saham/idx80/", "IDX80"], ["idxhidiv20", "/saham/idxhidiv20/", "HIDIV20"], ["kompas100", "/saham/kompas100/", "KOMPAS100"], ["idxbumn20", "/saham/idxbumn20/", "BUMN20"]].map(([k, h, l]) => `<a href="${h}"${active === k ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>`; }
// Halaman skrining indeks: kategori = status syariah menurut daftar saham syariah (content/data/syariah.json)
const syrList = JSON.parse(await readFile(join(ROOT, "content", "data", "syariah.json"), "utf8"));
const syrSet = new Set(syrList.items.map((x) => x.code));
const indexPage = async (idx, slug, lead, tab = slug) => {
  for (const x of idx.items) x.cat = syrSet.has(x.code) ? "Syariah" : "Nonsyariah";
  await out(`${slug}.json`, JSON.stringify({ updated: idx.updated, yldLabel: "Yield 12 bln", items: idx.items }));
  if (!idx.items.length) return;
  await out(`saham/${slug}/index.html`, layout({
    title: `Skrining Saham ${idx.name}`,
    description: `Cari dan bandingkan ${idx.items.length} saham ${idx.name} periode ${idx.period}: filter sektor, status syariah, harga per lot, dan yield dividen 12 bulan.`,
    path: `/saham/${slug}/`,
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Skrining ${esc(idx.name)}</span></nav>
  <header class="page-head"><h1>📊 Skrining saham ${esc(idx.name)}</h1>
    <p class="lead">${lead}, periode <strong>${esc(idx.period)}</strong>. Saring berdasarkan sektor, status syariah, harga per lot, dan yield dividen 12 bulan.</p></header>
  ${sahamTabs(tab)}
  ${idx.provisional ? `<p class="sh-prov">⚠️ ${esc(idx.provisional)}</p>` : ""}
  ${sahamForm(idx.items, "Status syariah", `/${slug}.json`)}
  <p class="sh-info"><span id="sh-count">${idx.items.length} emiten</span>${idx.updated ? ` · Harga per ${esc(idx.updated)}` : ""}</p>
  <div id="sh-grid" class="sh-grid"></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> konstituen ${esc(idx.name)} mengikuti pengumuman BEI (${esc(idx.note)}). Harga dan dividen dari Yahoo Finance, bisa tertunda. Yield dividen dihitung dari total dividen 12 bulan terakhir dibagi harga saat ini. Status syariah/nonsyariah mengacu pada <a href="/saham/syariah/">daftar saham syariah BEI</a> per ${esc(syrList.period)}. Bukan rekomendasi membeli atau menjual saham.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>`,
  }));
};
await indexPage(lq45, "lq45", "45 saham paling likuid dengan kapitalisasi pasar besar di Bursa Efek Indonesia");
const idx30 = await loadIndex("idx30");
await indexPage(idx30, "idx30", "30 saham dengan likuiditas tinggi, kapitalisasi pasar besar, dan fundamental yang baik — bagian paling elite dari LQ45");
const idx80 = await loadIndex("idx80");
await indexPage(idx80, "idx80", "80 saham dengan likuiditas tinggi dan kapitalisasi pasar besar — cakupan lebih luas dari LQ45, termasuk saham lapis kedua yang likuid");
const hidiv = await loadIndex("idxhidiv20");
await indexPage(hidiv, "idxhidiv20", "20 saham yang rutin membagikan dividen tunai dengan yield tinggi, likuid, dan berkapitalisasi pasar besar");
const kompas100 = await loadIndex("kompas100");
await indexPage(kompas100, "kompas100", "100 saham dengan likuiditas baik dan kapitalisasi pasar besar, hasil kerja sama BEI dengan harian Kompas");
const jii30 = await loadIndex("jii");
await indexPage(jii30, "jii", "30 saham syariah paling likuid di Bursa Efek Indonesia — bagian teratas dari JII70", "jii30");
const bumn20 = await loadIndex("idxbumn20");
await indexPage(bumn20, "idxbumn20", "20 saham BUMN, anak usaha BUMN, dan BUMD dengan likuiditas tinggi dan kapitalisasi pasar besar");
// ---------- Kalender dividen 2026 (tanggal ex-dividen dari Yahoo Finance) ----------
const CAL_YEAR = 2026;
const wibDate = (t) => new Date(t * 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const IDX_ORDER = ["JII70", "JII", "IDX30", "LQ45", "IDX80", "IDXHIDIV20", "KOMPAS100", "IDXBUMN20"];
// Seluruh emiten BEI (content/data/bei.json): yang belum terambil lewat indeks di atas diambil di sini.
{
  const bei = JSON.parse(await readFile(join(ROOT, "content", "data", "bei.json"), "utf8"));
  let snap = {};
  try { snap = JSON.parse(await readFile(join(ROOT, "content", "data", "bei-snapshot.json"), "utf8")); } catch {}
  const todo = bei.items.filter(({ code }) => !allQuotes[code]); let live = 0;
  for (const { code, name } of bei.items) nameOf[code] ||= { name, sector: "" };
  for (let i = 0; i < todo.length; i += 10) {
    await Promise.all(todo.slice(i, i + 10).map(async ({ code }) => {
      try { allQuotes[code] = await yahoo(code); live++; } catch { if (snap[code]) allQuotes[code] = snap[code]; }
    }));
  }
  if (live < todo.length) console.warn(`⚠ Yahoo Finance: ${live}/${todo.length} emiten BEI lain terambil langsung — sisanya memakai data cadangan.`);
}
const BEI_COUNT = Object.keys(allQuotes).length;
// ---------- Daftar saham syariah (content/data/syariah.json, dari berkas Daftar Saham Syariah BEI) ----------
const SYR_CAT = { ISSI: "Konstituen ISSI", HSC: "HSC (kepemilikan terkonsentrasi)", Akselerasi: "Papan Akselerasi" };
const syariah = JSON.parse(await readFile(join(ROOT, "content", "data", "syariah.json"), "utf8"));
const syrItems = syariah.items.map(({ code, name, sector, ket }) => shItem(code, name, sector || nameOf[code]?.sector || "Lainnya", SYR_CAT[ket] || ket, allQuotes[code]))
  .filter((x) => x.price);
const syrT = Math.max(0, ...syrItems.map((x) => x.t)), syrUpd = syrT ? fmtTs(syrT) : "";
const syrCodes = new Set(syariah.items.map((x) => x.code));
// Kode BEI yang tidak ada di daftar → halaman bisa menjawab "BBCA bukan saham syariah".
const syrNon = Object.fromEntries(Object.keys(allQuotes).filter((c) => !syrCodes.has(c)).sort().map((c) => [c, nameOf[c]?.name || ""]));
await out("syariah.json", JSON.stringify({ updated: syrUpd, yldLabel: "Yield 12 bln", items: syrItems, non: syrNon, nonLabel: `tidak termasuk daftar saham syariah per ${syariah.period}` }));
if (syrItems.length) await out("saham/syariah/index.html", layout({
  title: "Daftar Saham Syariah Indonesia",
  description: `Daftar ${syariah.items.length} saham syariah yang tercatat di Bursa Efek Indonesia per ${syariah.period}: cari kode atau nama, filter sektor, status ISSI, harga per lot, dan yield dividen.`,
  path: "/saham/syariah/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Daftar saham syariah Indonesia</span></nav>
  <header class="page-head"><h1>🕌 Daftar saham syariah Indonesia</h1>
    <p class="lead">Seluruh <strong>${syariah.items.length} saham syariah</strong> yang tercatat di Bursa Efek Indonesia per <strong>${esc(syariah.period)}</strong>. Cek apakah sebuah saham termasuk syariah, lalu saring berdasarkan sektor, status ISSI, harga per lot, dan yield dividen 12 bulan.</p></header>
  ${sahamTabs("syariah")}
  ${sahamForm(syrItems, "Keterangan", "/syariah.json")}
  <p class="sh-info"><span id="sh-count">${syrItems.length} emiten</span>${syrUpd ? ` · Harga per ${esc(syrUpd)}` : ""}</p>
  <div id="sh-grid" class="sh-grid"></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> sumber: ${esc(syariah.source)}. ${esc(syariah.note)} Saham yang tidak ada di daftar ini bukan saham syariah pada periode tersebut. Harga dan dividen dari Yahoo Finance, bisa tertunda${syrItems.length < syariah.items.length ? `; ${syariah.items.length - syrItems.length} saham tanpa data harga tidak ditampilkan (${syariah.items.filter((x) => !syrItems.some((y) => y.code === x.code)).map((x) => esc(x.code)).join(", ")})` : ""}. Bukan rekomendasi membeli atau menjual saham.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>`,
}));
// Cum date = 1 hari bursa sebelum ex-date. Hari libur bursa BEI dari content/data/libur-bursa.json
// (juga dipakai halaman /kalender-libur-bursa/). Tambahkan libur tahun berikutnya saat BEI mengumumkannya.
const LIBUR = JSON.parse(await readFile(join(ROOT, "content", "data", "libur-bursa.json"), "utf8"));
const IDX_HOLIDAYS = new Set(LIBUR.days.map((x) => x.date));
{
  const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const years = [...new Set(LIBUR.days.map((x) => x.date.slice(0, 4)))].filter((y) => y >= "2026").sort();
  const tradingDays = (y) => { let n = 0; for (const t = new Date(Date.UTC(+y, 0, 1)); t.getUTCFullYear() === +y; t.setUTCDate(t.getUTCDate() + 1)) { const w = t.getUTCDay(); if (w && w < 6 && !IDX_HOLIDAYS.has(t.toISOString().slice(0, 10))) n++; } return n; };
  const yearHtml = (y) => {
    const days = LIBUR.days.filter((x) => x.date.startsWith(y));
    const months = [...new Set(days.map((x) => x.date.slice(5, 7)))];
    return `<section class="lb-year" id="tahun-${y}"><h2>Libur bursa ${y} <small>${days.length} hari libur · ${tradingDays(y)} hari bursa</small></h2>
    ${months.map((m) => `<div class="lb-month"><h3>${BULAN[+m - 1]} ${y}</h3>${days.filter((x) => x.date.slice(5, 7) === m).map((x) => { const d = new Date(x.date + "T00:00:00Z");
      return `<div class="lb-row" data-d="${x.date}"><span class="lb-date"><b>${d.getUTCDate()}</b> ${BULAN[+m - 1].slice(0, 3)}</span><span class="lb-name">${esc(x.name)}<small>${HARI[d.getUTCDay()]}</small></span></div>`; }).join("")}</div>`).join("")}</section>`;
  };
  await out("kalender-libur-bursa/index.html", layout({
    title: `Kalender Libur Bursa ${years.join(" & ")}`,
    description: `Jadwal lengkap hari libur Bursa Efek Indonesia (BEI) ${years.join(" dan ")}: tanggal merah dan cuti bersama saat tidak ada perdagangan saham.`,
    path: "/kalender-libur-bursa/",
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Kalender libur bursa</span></nav>
  <header class="page-head"><h1>🗓️ Kalender libur bursa ${years.join(" & ")}</h1>
    <p class="lead">Hari-hari ketika Bursa Efek Indonesia tidak membuka perdagangan saham — libur nasional dan cuti bersama yang jatuh pada hari kerja. Pada tanggal ini tidak ada transaksi maupun penyelesaian (settlement).</p></header>
  <p class="lb-next" id="lb-next" hidden></p>
  <nav class="sh-tabs" aria-label="Pilih tahun">${years.map((y) => `<a href="#tahun-${y}">${y}</a>`).join("")}</nav>
  ${years.map(yearHtml).join("")}
  <aside class="note"><strong>Catatan:</strong> ${esc(LIBUR.note)} Libur nasional yang jatuh pada Sabtu/Minggu tidak dicantumkan. Lihat juga <a href="/kalender-dividen/2026/">kalender dividen</a> — tanggal cum date dihitung dengan melewati hari libur bursa ini.</aside>
</div>
<script>
(() => { const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); let next = null;
  for (const r of document.querySelectorAll(".lb-row")) { if (r.dataset.d < today) r.classList.add("lb-past"); else if (!next) { next = r; r.classList.add("lb-now"); } }
  if (next) { const el = document.getElementById("lb-next"); el.innerHTML = "Libur bursa berikutnya: <strong>" + next.querySelector(".lb-name").firstChild.textContent + "</strong> — " + next.querySelector("small").textContent + ", " + new Date(next.dataset.d + "T00:00:00Z").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); el.hidden = false; } })();
</script>`,
  }));
}
const cumOf = (ex) => { const d = new Date(ex + "T00:00:00Z"); do d.setUTCDate(d.getUTCDate() - 1); while ([0, 6].includes(d.getUTCDay()) || IDX_HOLIDAYS.has(d.toISOString().slice(0, 10))); return d.toISOString().slice(0, 10); };
const calRows = Object.entries(allQuotes).flatMap(([code, q]) => (q.divs || [])
  .map((d) => ({ ex: wibDate(d.t), d })).map(({ ex, d }) => ({ ex, cum: cumOf(ex), d }))
  .filter(({ cum }) => cum.startsWith(String(CAL_YEAR)))
  .map(({ ex, cum, d }) => ({ code, ...nameOf[code], ex, cum, amt: Number(d.amt) || 0, price: Number(q.price) || 0,
    idx: IDX_ORDER.filter((n) => memberOf[code]?.has(n)) })))
  .sort((a, b) => a.cum.localeCompare(b.cum) || b.amt / (b.price || 1) - a.amt / (a.price || 1));
// Dividen yang sudah diumumkan tapi belum tercatat di Yahoo (content/dividends.json, bisa diubah di admin).
// Dipakai hanya jika Yahoo belum punya dividen emiten itu dalam ±10 hari dari tanggal ex.
{
  let man = [];
  try { man = JSON.parse(await readFile(join(ROOT, "content", "dividends.json"), "utf8")).dividends || []; } catch {}
  for (const d of man) {
    const code = String(d.code || "").trim().toUpperCase(), ex = String(d.ex || "").slice(0, 10), amt = Number(d.amt) || 0;
    const cum = d.cum ? String(d.cum).slice(0, 10) : ex ? cumOf(ex) : "";
    if (!code || !ex || !cum.startsWith(String(CAL_YEAR)) || !amt) continue;
    const near = (allQuotes[code]?.divs || []).some((y) => Math.abs(new Date(wibDate(y.t)) - new Date(ex)) <= 10 * 86400000);
    if (near) continue;
    calRows.push({ code, ...(nameOf[code] || { name: "" }), ex, cum, amt, price: Number(allQuotes[code]?.price) || 0,
      idx: IDX_ORDER.filter((n) => memberOf[code]?.has(n)), manual: true, estimate: !!d.estimate, type: d.type || "", pay: d.pay || "", note: d.note || "" });
  }
  calRows.sort((a, b) => a.cum.localeCompare(b.cum) || b.amt / (b.price || 1) - a.amt / (a.price || 1));
}
const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const shNorm = (s = "") => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const fmtDayIso = (s) => { const d = new Date(s + "T00:00:00Z"); return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`; };
const fmtRp = (n) => "Rp" + n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
const calMonths = BULAN.map((b, i) => ({ b, m: String(i + 1).padStart(2, "0"), rows: calRows.filter((r) => r.cum.slice(5, 7) === String(i + 1).padStart(2, "0")) }));
const calTotal = calRows.length, calCodes = new Set(calRows.map((r) => r.code)).size;
if (calTotal) await out(`kalender-dividen/${CAL_YEAR}/index.html`, layout({
  title: `Kalender Dividen Saham ${CAL_YEAR}`,
  description: `${calTotal} pembagian dividen dari ${calCodes} emiten Bursa Efek Indonesia sepanjang ${CAL_YEAR}: cum date, ex-date, nilai per lembar, yield, dan keanggotaan indeks.`,
  path: `/kalender-dividen/${CAL_YEAR}/`,
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Kalender dividen ${CAL_YEAR}</span></nav>
  <header class="page-head"><h1>📅 Kalender dividen ${CAL_YEAR}</h1>
    <p class="lead">${calTotal} pembagian dividen dari ${calCodes} emiten di Bursa Efek Indonesia sepanjang ${CAL_YEAR} — dipantau dari ${BEI_COUNT} saham tercatat — diurutkan per tanggal cum date.</p></header>
  <p class="dv-links">Ingin menyaring saham per indeks? Buka <a href="/saham/">skrining saham</a> JII70, IDX30, LQ45, IDX80, IDXHIDIV20, KOMPAS100, JII, dan IDXBUMN20.</p>
  <form id="dv-form" class="sh-form" autocomplete="off">
    <label><span>Cari</span><input type="search" name="q" placeholder="Kode atau nama, mis. Adaro atau AADI ADRO"></label>
    <label><span>Bulan</span><select name="m"><option value="">Semua bulan</option>${calMonths.filter((x) => x.rows.length).map((x) => `<option value="${x.m}">${x.b}</option>`).join("")}</select></label>
    <label><span>Indeks</span><select name="idx"><option value="">Semua indeks</option>${IDX_ORDER.map((n) => `<option>${n}</option>`).join("")}<option value="none">Non-indeks</option></select></label>
    <label><span>Yield minimal</span><select name="y"><option value="">Semua</option><option value="2">≥ 2%</option><option value="5">≥ 5%</option><option value="8">≥ 8%</option></select></label>
    <button type="reset" class="btn btn-sm btn-ghost">Reset</button>
  </form>
  <p class="sh-info"><span id="dv-count">${calTotal} pembagian dividen</span> · Tanggal besar = <strong>cum date</strong> (pasar reguler): beli paling lambat hari itu untuk mendapat dividen. Ex-date jatuh 1 hari bursa sesudahnya.</p>
  <div id="dv-list">${calMonths.filter((x) => x.rows.length).map((x) => `<section class="dv-month" data-m="${x.m}"><h2>${x.b} ${CAL_YEAR} <small>${x.rows.length} dividen</small></h2>
    <ul class="dv-rows">${x.rows.map((r) => { const y = r.price ? (r.amt / r.price) * 100 : 0; const d = new Date(r.cum + "T00:00:00Z");
      return `<li class="dv-row" data-c="${esc(r.code.toLowerCase())}" data-q="${esc(shNorm(`${r.code} ${r.name} ${STOCK_ALIAS[r.code] || ""} ${r.type || ""}`))}" data-idx="${r.idx.join(" ")}" data-y="${y.toFixed(2)}">
      <div class="dv-date"><b>${d.getUTCDate()}</b><span>${BULAN[d.getUTCMonth()].slice(0, 3)}</span></div>
      <div class="dv-main"><p class="dv-code">${esc(r.code)} <span>${esc(r.name)}</span></p><p class="dv-ex">Ex-date ${fmtDayIso(r.ex)}</p><p class="dv-tags">${r.type ? `<span class="sh-tag">${esc(r.type)}</span>` : ""}${r.idx.map((n) => `<span class="sh-tag${n.startsWith("JII") ? " sh-cat" : ""}">${n}</span>`).join("")}</p>${r.manual && (r.pay || r.note) ? `<p class="dv-note">${r.pay ? `Dibayar ${fmtDayIso(r.pay)}` : ""}${r.pay && r.note ? " · " : ""}${esc(r.note)}</p>` : ""}</div>
      <div class="dv-amt"><b>${r.estimate ? "±" : ""}${fmtRp(r.amt)}</b><span>/lembar${r.estimate ? " (perkiraan)" : ""}${y ? ` · ${y.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%` : ""}</span></div></li>`; }).join("")}</ul></section>`).join("")}</div>
  <p id="dv-empty" class="sh-empty" hidden>Tidak ada dividen yang cocok dengan filter ini.</p>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> mencakup seluruh emiten saham yang tercatat di BEI; “Non-indeks” berarti emiten di luar JII70, IDX30, LQ45, IDX80, IDXHIDIV20, KOMPAS100, JII, dan IDXBUMN20. Data dividen dan tanggal ex-dividen dari Yahoo Finance; cum date dihitung 1 hari bursa sebelum ex-date dengan memperhitungkan hari libur bursa BEI, ditambah dividen yang sudah diumumkan emiten tetapi belum tercatat di Yahoo (tanda ± berarti nilai per lembar masih perkiraan, misalnya dividen dalam dolar AS yang kursnya belum ditetapkan); nilai per lembar dapat disesuaikan setelah aksi korporasi (misalnya stock split). Yield per pembagian dihitung terhadap harga saat ini, bukan harga saat dividen diumumkan. Tanggal cum date, recording date, dan pembayaran mengikuti pengumuman resmi emiten di BEI/KSEI. Bukan rekomendasi membeli atau menjual saham.</aside>
</div>
<script>const DV_CODES = "${[...new Set([...Object.keys(allQuotes), ...calRows.map((r) => r.code)])].sort().join(" ")}";</script>
<script src="/assets/saham.js?v=${BUILD}" defer></script>
<script>
addEventListener("DOMContentLoaded", () => { const f = document.getElementById("dv-form"), rows = [...document.querySelectorAll(".dv-row")], months = [...document.querySelectorAll(".dv-month")], cnt = document.getElementById("dv-count"), empty = document.getElementById("dv-empty");
  const codes = new Set(DV_CODES.toLowerCase().split(" ")), emptyText = empty.textContent;
  const run = () => { const v = Object.fromEntries(new FormData(f)); const m = window.shMatcher(v.q || "", codes); let n = 0;
    rows.forEach((r) => { const ok = m(r.dataset.q, r.dataset.c) && (!v.idx || (v.idx === "none" ? !r.dataset.idx : r.dataset.idx.split(" ").includes(v.idx))) && (!v.y || Number(r.dataset.y) >= Number(v.y)) && (!v.m || r.closest(".dv-month").dataset.m === v.m); r.hidden = !ok; if (ok) n++; });
    months.forEach((mo) => { const k = [...mo.querySelectorAll(".dv-row")].filter((r) => !r.hidden).length; mo.hidden = !k; mo.querySelector("h2 small").textContent = k + " dividen"; });
    cnt.textContent = n + " pembagian dividen"; empty.hidden = n > 0;
    const t = window.shNorm(v.q || "").toUpperCase();
    empty.textContent = !n && /^[A-Z0-9]{4}$/.test(t) && codes.has(t.toLowerCase()) && !v.m && !v.idx && !v.y ? t + " belum membagikan dividen yang tercatat pada ${CAL_YEAR}." : !n && /^[A-Z]{4}$/.test(t) && !codes.has(t.toLowerCase()) && !rows.some((r) => r.dataset.q.includes(t.toLowerCase())) ? "Kode " + t + " tidak ditemukan di daftar emiten BEI." : emptyText;
    try { const u = new URL(location.href); for (const [k, val] of Object.entries(v)) val ? u.searchParams.set(k, val) : u.searchParams.delete(k); history.replaceState(null, "", u); } catch {} };
  f.addEventListener("input", run); f.addEventListener("reset", () => setTimeout(run, 0)); f.addEventListener("submit", (e) => e.preventDefault());
  const p = new URLSearchParams(location.search); for (const [k, val] of p) if (f.elements[k]) f.elements[k].value = val; run(); });
</script>`,
}));



// ---------- Daftar sekuritas Anggota Bursa (content/data/sekuritas.json) ----------
{
  const sk = JSON.parse(await readFile(join(ROOT, "content", "data", "sekuritas.json"), "utf8"));
  const LIC = { "Perantara Pedagang Efek": "Broker (PPE)", "Penjamin Emisi Efek": "Penjamin emisi (PEE)", "Manajer Investasi": "Manajer investasi (MI)" };
  const rows = [...sk.items].sort((a, b) => a.code.localeCompare(b.code));
  await out("saham/sekuritas/index.html", layout({
    title: "Daftar Sekuritas di Indonesia",
    description: `Daftar ${rows.length} perusahaan sekuritas Anggota Bursa Efek Indonesia: kode broker, nama, izin usaha (broker, penjamin emisi, manajer investasi), dan aplikasi trading.`,
    path: "/saham/sekuritas/",
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Daftar sekuritas</span></nav>
  <header class="page-head"><h1>🏦 Daftar sekuritas di Indonesia</h1>
    <p class="lead">${rows.length} perusahaan sekuritas yang menjadi <strong>Anggota Bursa</strong> Efek Indonesia — tempat Anda membuka rekening efek untuk membeli saham. Cari berdasarkan kode broker, nama, atau aplikasi.</p></header>
  <form id="sk-form" class="sh-form" autocomplete="off">
    <label><span>Cari</span><input type="search" name="q" placeholder="Kode broker, nama, atau aplikasi, mis. YP atau Stockbit"></label>
    <label><span>Izin usaha</span><select name="lic"><option value="">Semua</option>${Object.entries(LIC).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("")}</select></label>
    <label><span>Aplikasi</span><select name="app"><option value="">Semua</option><option value="1">Punya aplikasi populer</option></select></label>
    <button type="reset" class="btn btn-sm btn-ghost">Reset</button>
  </form>
  <p class="sh-info"><span id="sk-count">${rows.length} sekuritas</span></p>
  <div class="sk-list" id="sk-list">${rows.map((x) => `<article class="sk-row" data-hay="${esc(`${x.code} ${x.name} ${x.app || ""}`)}" data-lic="${esc(x.license.join("|"))}" data-app="${x.app ? 1 : ""}">
    <span class="sk-code">${esc(x.code)}</span>
    <div><p class="sk-name">${esc(x.name)}</p>
      <p class="sk-tags">${x.app ? `<span class="sh-tag sk-app">📱 ${esc(x.app)}</span>` : ""}${x.license.map((l) => `<span class="sh-tag">${esc(LIC[l] || l)}</span>`).join("")}</p></div>
  </article>`).join("")}
  <p class="sh-empty" hidden>Tidak ada sekuritas yang cocok.</p></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> sumber: ${esc(sk.source)}${sk.period ? ` per ${esc(sk.period)}` : ""}. Kode broker adalah kode dua huruf yang tampil di data transaksi bursa (broker summary). PPE = Perantara Pedagang Efek (melayani jual-beli saham nasabah); PEE = Penjamin Emisi Efek (dapat menjadi penjamin IPO); MI = Manajer Investasi. Nama aplikasi hanya untuk sekuritas yang aplikasinya dikenal luas. Pastikan sekuritas terdaftar dan diawasi OJK sebelum membuka rekening.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>
<script>
document.addEventListener("DOMContentLoaded", () => {
  const f = document.getElementById("sk-form"), rows = [...document.querySelectorAll(".sk-row")], cnt = document.getElementById("sk-count"), empty = document.querySelector("#sk-list .sh-empty");
  const codes = new Set(rows.map((r) => r.querySelector(".sk-code").textContent.toLowerCase()));
  for (const r of rows) r.hay = window.shNorm(r.dataset.hay);
  const run = () => {
    const m = window.shMatcher(f.q.value, codes); let n = 0;
    for (const r of rows) { const ok = m(r.hay, r.querySelector(".sk-code").textContent) && (!f.lic.value || r.dataset.lic.split("|").includes(f.lic.value)) && (!f.app.value || r.dataset.app); r.hidden = !ok; if (ok) n++; }
    cnt.textContent = n + " sekuritas"; empty.hidden = n > 0;
  };
  f.addEventListener("input", run); f.addEventListener("reset", () => setTimeout(run, 0)); f.addEventListener("submit", (e) => e.preventDefault());
  const q = new URLSearchParams(location.search).get("q"); if (q) { f.q.value = q; run(); }
});
</script>`,
  }));
}
const IPO_INFO = {}, IPO_DATE = {};
// ---------- Daftar saham IPO sejak e-IPO (content/data/ipo.json) ----------
// Harga IPO disesuaikan dengan stock split sesudah listing (data split Yahoo Finance; cadangan: ipo-snapshot.json).
{
  const ipoData = JSON.parse(await readFile(join(ROOT, "content", "data", "ipo.json"), "utf8"));
  let ipoSnap = {};
  try { ipoSnap = JSON.parse(await readFile(join(ROOT, "content", "data", "ipo-snapshot.json"), "utf8")); } catch {}
  const splitInfo = {}; let live = 0;
  const list = ipoData.items || [];
  // Harga IPO sebelum e-IPO (content/data/ipo-lama.json) — hanya ditampilkan di Daftar saham Indonesia
  const lama = (JSON.parse(await readFile(join(ROOT, "content", "data", "ipo-lama.json"), "utf8")).items || []).filter((x) => !list.some((y) => y.code === x.code));
  const fetchList = [...list, ...lama];
  for (let i = 0; i < fetchList.length; i += 10) {
    await Promise.all(fetchList.slice(i, i + 10).map(async ({ code }) => {
      try {
        const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${code}.JK?range=max&interval=3mo&events=split`, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "Mozilla/5.0" } });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const res = (await r.json()).chart.result[0];
        splitInfo[code] = { splits: Object.values(res.events?.splits || {}).map((v) => ({ t: v.date, r: v.numerator / v.denominator })), price: res.meta.regularMarketPrice, time: res.meta.regularMarketTime };
        live++;
      } catch { if (ipoSnap[code]) splitInfo[code] = ipoSnap[code]; }
    }));
  }
  const expect = fetchList.filter(({ code }) => !ipoSnap[code]?.noYahoo).length; // noYahoo: saham disuspensi lama, tak ada data di Yahoo
  if (live < expect) console.warn(`⚠ Yahoo Finance: ${live}/${expect} data split saham IPO terambil langsung — sisanya memakai data cadangan.`);
  const SEC = { "Barang Baku": "Material Dasar", "Barang Konsumen Non-Primer": "Konsumer Sekunder", "Barang Konsumen Primer": "Konsumer Primer", "Perindustrian": "Industri", "Properti & Real Estat": "Properti", "Teknologi": "Teknologi & Media" };
  const rows = list.map((it0) => {
    const it = { ...it0, sector: SEC[it0.sector] || it0.sector || nameOf[it0.code]?.sector || "" };
    const s = splitInfo[it.code] || {}, listedT = new Date(it.listed + "T00:00:00+07:00").getTime() / 1000;
    const factor = (s.splits || []).filter((x) => x.t > listedT).reduce((a, x) => a * (Number(x.r) || 1), 1);
    const price = Number(allQuotes[it.code]?.price) || Number(s.price) || 0;
    const ipo = Number(it.ipo) || 0, adj = ipo ? ipo / factor : 0;
    const chg = adj && price ? (price / adj - 1) * 100 : null;
    return { ...it, price, adj, factor, chg, year: it.listed.slice(0, 4) };
  }).sort((a, b) => b.listed.localeCompare(a.listed) || a.code.localeCompare(b.code));
  for (const r of rows) if (r.listed) IPO_DATE[r.code] = r.listed;
  for (const r of rows) if (r.adj) IPO_INFO[r.code] = { ipo: r.ipo, adj: Math.round(r.adj * 100) / 100, chg: r.chg === null ? null : Math.round(r.chg * 10) / 10, uw: r.uw || [], nameIpo: r.nameIpo || "" };
  {
    const beiListed = Object.fromEntries(JSON.parse(await readFile(join(ROOT, "content", "data", "saham-bei.json"), "utf8")).items.map((x) => [x.code, x.listed]));
    for (const it of lama) {
      const ipo = Number(it.ipo) || 0; if (!ipo) continue;
      const s = splitInfo[it.code] || {}, listedT = new Date((it.listedIpo || beiListed[it.code] || "1970-01-01") + "T00:00:00+07:00").getTime() / 1000;
      const factor = (s.splits || []).filter((x) => x.t > listedT).reduce((a, x) => a * (Number(x.r) || 1), 1) * (Number(it.splitExtra) || 1);
      const adj = ipo / factor, price = Number(allQuotes[it.code]?.price) || Number(s.price) || 0;
      IPO_INFO[it.code] = { ipo, adj: Math.round(adj * 100) / 100, chg: price && !it.splitUnknown ? Math.round((price / adj - 1) * 1000) / 10 : null, nameIpo: it.nameIpo || "", splitUnknown: !!it.splitUnknown, uw: it.uw || [], listedIpo: it.listedIpo || "" };
    }
  }
  const years = [...new Set(rows.map((r) => r.year))].sort().reverse();
  const known = rows.filter((r) => r.chg !== null), up = known.filter((r) => r.chg >= 0.05).length;
  const sectors = [...new Set(rows.map((r) => r.sector).filter(Boolean))].sort();
  const pct = (n) => (n > 0 ? "+" : "") + n.toLocaleString("id-ID", { maximumFractionDigits: n > -10 && n < 10 ? 1 : 0 }) + "%";
  const tgl = (s) => { const d = new Date(s + "T00:00:00Z"); return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`; };
  const ipoCodes = rows.map((r) => r.code.toLowerCase()).join(" ");
  // Penjamin pelaksana emisi → kode broker (dari daftar sekuritas Anggota Bursa)
  const skItems = JSON.parse(await readFile(join(ROOT, "content", "data", "sekuritas.json"), "utf8")).items;
  const skKey = (n) => String(n).toLowerCase().replace(/^pt\.?\s+/, "").replace(/\s*(&|\band\b)\s*/g, " & ").replace(/\s+tbk\.?$/, "").replace(/\s+(indonesia|asia)$/, "").replace(/\bkay hian\b/, "uob kay hian").replace(/\buob uob\b/, "uob").trim();
  const skMap = new Map(skItems.map((x) => [skKey(x.name), x.code]));
  // Sekuritas yang sudah tidak aktif (tidak ada di daftar sekuritas), ditampilkan dengan kode broker lama dan keterangan.
  for (const [n, c] of [["Royal Investium Sekuritas", "LH, izin dicabut 2025"], ["Valbury Sekuritas", "CP, kini KB Valbury Sekuritas"], ["Wanteg Sekuritas", "AN, izin dicabut 14 Agustus 2026"]]) if (!skMap.has(skKey(n))) skMap.set(skKey(n), c);
  for (const v of Object.values(IPO_INFO)) v.uw = (v.uw || []).map((u) => { const c = skMap.get(skKey(u)); return String(u).replace(/\s+(Indonesia|Asia)$/, "") + (c ? ` (${c})` : ""); });
  const uwShort = (n) => String(n).replace(/\s+(Indonesia|Asia)$/, "");
  const uwCount = {};
  for (const r of rows) for (const u of r.uw || []) uwCount[uwShort(u)] = (uwCount[uwShort(u)] || 0) + 1;
  const uwOpts = Object.keys(uwCount).sort((a, b) => a.localeCompare(b));
  const uwN = rows.filter((r) => r.uw?.length).length;
  const uwHtml = (r) => r.uw?.length ? `<p class="ip-uw">Penjamin emisi: ${r.uw.map((u) => { const c = skMap.get(skKey(u)); return `${esc(uwShort(u))}${c ? ` <abbr title="Kode broker">${esc(c)}</abbr>` : ""}`; }).join(", ")}</p>` : "";
  await out("saham/ipo/index.html", layout({
    title: "Daftar Saham IPO sejak e-IPO",
    description: `${rows.length} saham yang IPO di Bursa Efek Indonesia sejak e-IPO berlaku (Maret 2021): tanggal listing, sektor, harga IPO, harga terkini, dan kinerja sejak IPO.`,
    path: "/saham/ipo/",
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Saham IPO</span></nav>
  <header class="page-head"><h1>🚀 Daftar saham IPO sejak e-IPO</h1>
    <p class="lead">${rows.length} emiten melantai di Bursa Efek Indonesia sejak penawaran umum perdana memakai sistem elektronik <strong>e-IPO</strong> (emiten pertama: UNIQ, 8 Maret 2021). Dari ${known.length} saham yang harga IPO-nya tercatat, <strong>${up} saham</strong> kini di atas harga IPO dan ${known.length - up} di bawah atau sama.</p></header>
  <div class="ip-years" id="ip-years">${years.map((y) => `<button type="button" data-y="${y}"><b>${rows.filter((r) => r.year === y).length}</b> IPO ${y}</button>`).join("")}</div>
  <form id="ip-form" class="sh-form" autocomplete="off">
    <label><span>Cari</span><input type="search" name="q" placeholder="Kode, nama, atau penjamin emisi"></label>
    <label><span>Tahun listing</span><select name="y"><option value="">Semua tahun</option>${years.map((y) => `<option>${y}</option>`).join("")}</select></label>
    <label><span>Sektor</span><select name="sector"><option value="">Semua sektor</option>${sectors.map((v) => `<option>${esc(v)}</option>`).join("")}</select></label>
    <label><span>Kinerja</span><select name="k"><option value="">Semua</option><option value="up">Di atas harga IPO</option><option value="flat">Sama dengan harga IPO</option><option value="down">Di bawah harga IPO</option><option value="na">Harga IPO belum tercatat</option></select></label>
    <label><span>Penjamin emisi</span><select name="uw"><option value="">Semua penjamin</option>${uwOpts.map((v) => `<option value="${esc(v)}">${esc(v)}${skMap.get(skKey(v)) ? ` (${esc(skMap.get(skKey(v)))})` : ""} · ${uwCount[v]}</option>`).join("")}</select></label>
    <label><span>Urutkan</span><select name="sort"><option value="new">Listing terbaru</option><option value="old">Listing terlama</option><option value="best">Kinerja tertinggi</option><option value="worst">Kinerja terendah</option><option value="code">Kode A–Z</option></select></label>
    <button type="reset" class="btn btn-sm btn-ghost">Reset</button>
  </form>
  <p class="sh-info"><span id="ip-count">${rows.length} saham</span> · Kinerja = harga terkini dibanding harga IPO (disesuaikan stock split).</p>
  <ul id="ip-list" class="ip-list">${rows.map((r) => `<li class="ip-row" data-c="${esc(r.code.toLowerCase())}" data-q="${esc(shNorm(`${r.code} ${r.name} ${r.former || ""} ${STOCK_ALIAS[r.code] || ""} ${r.sector} ${(r.uw || []).map((u) => uwShort(u) + " " + (skMap.get(skKey(u)) || "")).join(" ")}`))}" data-u="${esc((r.uw || []).map(uwShort).join("|"))}" data-y="${r.year}" data-l="${r.listed}" data-s="${esc(r.sector)}" data-k="${r.chg === null ? "na" : Math.abs(r.chg) < 0.05 ? "flat" : r.chg > 0 ? "up" : "down"}" data-chg="${r.chg ?? ""}">
    <div class="ip-main"><img class="ip-logo" src="https://assets.stockbit.com/logos/companies/${esc(r.code)}.png" alt="" loading="lazy" width="40" height="40" onerror="this.style.visibility='hidden'"><div><p class="dv-code">${esc(r.code)} <span>${esc(r.name)}</span></p>
      ${r.former ? `<p class="ip-former">Dulu: ${esc(r.former)}</p>` : ""}
      <p class="ip-meta">Listing ${tgl(r.listed)}${r.sector ? ` · ${esc(r.sector)}` : ""}${r.board && r.board !== "Utama" ? ` · Papan ${esc(r.board)}` : ""}</p>
      ${uwHtml(r)}</div></div>
    <dl class="ip-stats"><div><dt>Harga IPO</dt><dd>${r.adj ? fmtRp(Math.round(r.adj * 100) / 100) : "—"}${r.factor !== 1 && r.adj ? `<small title="Harga IPO awal ${fmtRp(r.ipo)}, disesuaikan stock split">split</small>` : ""}</dd></div>
      <div><dt>Harga kini</dt><dd>${r.price ? fmtRp(r.price) : "—"}</dd></div>
      <div><dt>Sejak IPO</dt><dd class="${r.chg === null || Math.abs(r.chg) < 0.05 ? "" : r.chg > 0 ? "ip-up" : "ip-down"}">${r.chg === null ? "—" : pct(r.chg)}</dd></div></dl></li>`).join("")}</ul>
  <p id="ip-empty" class="sh-empty" hidden>Tidak ada saham IPO yang cocok dengan filter ini.</p>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> daftar emiten dan tanggal listing dari data Bursa Efek Indonesia; harga IPO dari pengumuman penawaran umum yang dikutip media (Kontan, StockWatch). Harga IPO yang belum tercatat ditandai “—” dan akan dilengkapi bertahap. Penjamin pelaksana emisi (${uwN} saham) dari berita penawaran umum di StockWatch; yang belum tercatat akan dilengkapi bertahap. Harga terkini dari Yahoo Finance dan bisa tertunda. Kinerja belum memperhitungkan dividen. Bukan rekomendasi membeli atau menjual saham.</aside>
</div>
<script>const IP_CODES = "${ipoCodes}";</script>
<script src="/assets/saham.js?v=${BUILD}" defer></script>
<script>
addEventListener("DOMContentLoaded", () => { const f = document.getElementById("ip-form"), list = document.getElementById("ip-list"), rows = [...list.children], cnt = document.getElementById("ip-count"), empty = document.getElementById("ip-empty"), codes = new Set(IP_CODES.split(" "));
  const num = (r) => r.dataset.chg === "" ? null : Number(r.dataset.chg);
  const chips = [...document.querySelectorAll("#ip-years button")];
  for (const c of chips) c.addEventListener("click", () => { f.y.value = f.y.value === c.dataset.y ? "" : c.dataset.y; run(); });
  const run = () => { const v = Object.fromEntries(new FormData(f)); const m = window.shMatcher(v.q || "", codes); let n = 0;
    rows.forEach((r) => { const ok = m(r.dataset.q, r.dataset.c) && (!v.y || r.dataset.y === v.y) && (!v.sector || r.dataset.s === v.sector) && (!v.k || r.dataset.k === v.k) && (!v.uw || r.dataset.u.split("|").includes(v.uw)); r.hidden = !ok; if (ok) n++; });
    const s = v.sort || "new", cmp = { new: (a, b) => b.dataset.l.localeCompare(a.dataset.l), old: (a, b) => a.dataset.l.localeCompare(b.dataset.l), code: (a, b) => a.dataset.c.localeCompare(b.dataset.c),
      best: (a, b) => (num(b) ?? -1e9) - (num(a) ?? -1e9), worst: (a, b) => (num(a) ?? 1e9) - (num(b) ?? 1e9) }[s];
    rows.slice().sort(cmp).forEach((r) => list.append(r));
    cnt.textContent = n + " saham"; empty.hidden = n > 0;
    for (const c of chips) c.setAttribute("aria-pressed", c.dataset.y === v.y ? "true" : "false");
    try { const u = new URL(location.href); for (const [k, val] of Object.entries(v)) val && !(k === "sort" && val === "new") ? u.searchParams.set(k, val) : u.searchParams.delete(k); history.replaceState(null, "", u); } catch {} };
  f.addEventListener("input", run); f.addEventListener("reset", () => setTimeout(run, 0)); f.addEventListener("submit", (e) => e.preventDefault());
  const p = new URLSearchParams(location.search); for (const [k, val] of p) if (f.elements[k]) f.elements[k].value = val; run(); });
</script>`,
  }));
}

// ---------- Riwayat saham delisting BEI (content/data/delisting.json) ----------
{
  const dl = JSON.parse(await readFile(join(ROOT, "content", "data", "delisting.json"), "utf8"));
  const TYPE = { forced: "Delisting paksa", voluntary: "Delisting sukarela", merger: "Merger", unknown: "Jenis belum diketahui" };
  const rows = [...dl.items].sort((a, b) => b.date.slice(0, 4).localeCompare(a.date.slice(0, 4)) || b.date.localeCompare(a.date) || a.code.localeCompare(b.code));
  const years = [...new Set(rows.map((x) => x.date.slice(0, 4)))];
  await out("saham/delisting/index.html", layout({
    title: "Riwayat Saham Delisting BEI",
    description: `Riwayat ${rows.length} saham yang dihapus pencatatannya (delisting) dari Bursa Efek Indonesia: kode, nama emiten, tanggal efektif, jenis, dan alasan delisting.`,
    path: "/saham/delisting/",
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Saham delisting</span></nav>
  <header class="page-head"><h1><img class="ico-logo" src="/assets/delisting.svg" alt="" width="24" height="24">Riwayat saham delisting BEI</h1>
    <p class="lead">${rows.length} saham yang sudah dihapus pencatatannya dari Bursa Efek Indonesia, baik karena dipaksa bursa (pailit, suspensi lama) maupun atas permintaan emiten sendiri. Cari kode atau nama emiten.</p></header>
  <form id="dl-form" class="sh-form" autocomplete="off">
    <label><span>Cari</span><input type="search" name="q" placeholder="Kode atau nama, mis. SRIL atau Sritex"></label>
    <label><span>Jenis</span><select name="t"><option value="">Semua</option>${Object.entries(TYPE).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label>
    <label><span>Tahun</span><select name="y"><option value="">Semua</option>${years.map((y) => `<option>${y}</option>`).join("")}</select></label>
    <button type="reset" class="btn btn-sm btn-ghost">Reset</button>
  </form>
  <p class="sh-info"><span id="dl-count">${rows.length} saham</span></p>
  <div class="sk-list" id="dl-list">${rows.map((x) => `<article class="sk-row" data-hay="${esc(`${x.code} ${x.name} ${STOCK_ALIAS[x.code] || ""}`)}" data-t="${x.type}" data-y="${x.date.slice(0, 4)}">
    <span class="sk-code">${esc(x.code)}</span>
    <div><p class="sk-name">${esc(x.name)}</p>
      <p class="sk-tags"><span class="sh-tag">${x.date.length === 4 ? x.date : fmtDayIso(x.date)}</span><span class="sh-tag${x.type !== "forced" ? " sh-cat" : ""}">${TYPE[x.type] || esc(x.type)}</span><span class="sh-tag">${esc(x.reason)}</span></p></div>
  </article>`).join("")}
  <p class="sh-empty" hidden>Tidak ada saham delisting yang cocok.</p></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> sumber: ${esc(dl.source)}. ${esc(dl.note)} Tanggal adalah tanggal efektif penghapusan pencatatan (hanya tahun bila tanggal pastinya belum diketahui). Emiten yang delisting wajib menawarkan pembelian kembali (buyback) saham publik sesuai ketentuan OJK dan BEI; saham yang sudah delisting tidak bisa lagi diperdagangkan di bursa, tetapi tetap tercatat atas nama pemegangnya di KSEI.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>
<script>
document.addEventListener("DOMContentLoaded", () => {
  const f = document.getElementById("dl-form"), rows = [...document.querySelectorAll("#dl-list .sk-row")], cnt = document.getElementById("dl-count"), empty = document.querySelector("#dl-list .sh-empty");
  const codes = new Set(rows.map((r) => r.querySelector(".sk-code").textContent.toLowerCase()));
  for (const r of rows) r.hay = window.shNorm(r.dataset.hay);
  const run = () => {
    const m = window.shMatcher(f.q.value, codes); let n = 0;
    for (const r of rows) { const ok = m(r.hay, r.querySelector(".sk-code").textContent) && (!f.t.value || r.dataset.t === f.t.value) && (!f.y.value || r.dataset.y === f.y.value); r.hidden = !ok; if (ok) n++; }
    cnt.textContent = n + " saham"; empty.hidden = n > 0;
  };
  f.addEventListener("input", run); f.addEventListener("reset", () => setTimeout(run, 0)); f.addEventListener("submit", (e) => e.preventDefault());
  const q = new URLSearchParams(location.search).get("q"); if (q) { f.q.value = q; run(); }
});
</script>`,
  }));
}

// ---------- Daftar seluruh saham BEI (content/data/saham-bei.json, dari berkas Daftar Saham BEI) ----------
{
  const all = JSON.parse(await readFile(join(ROOT, "content", "data", "saham-bei.json"), "utf8"));
  const nk = (n) => String(n).toLowerCase().replace(/\b(pt|tbk)\b|[^a-z0-9]/g, "").slice(0, 12);
  const items = all.items.map(({ code, name, sector, listed, shares, board }) => {
    const x = shItem(code, name, sector || nameOf[code]?.sector || "Lainnya", syrSet.has(code) ? "Syariah" : "Nonsyariah", allQuotes[code]);
    const ip = IPO_INFO[code];
    return { ...x, board: board || "", listed: listed || "", shares: Number(shares) || 0, mcap: Math.round(x.price * (Number(shares) || 0)), ...(ip ? { ipo: ip.adj, ipo0: ip.ipo, ipoChg: ip.chg, ...(ip.splitUnknown ? { ipoSplitUnk: 1 } : {}), ...(ip.nameIpo && nk(ip.nameIpo) !== nk(name) ? { ipoAs: ip.nameIpo } : {}), ...(ip.uw?.length ? { ipoUw: ip.uw } : {}), ...(ip.listedIpo ? { ipoListed: ip.listedIpo } : {}) } : {}), ...(!ip?.listedIpo && IPO_DATE[code] && IPO_DATE[code] !== listed ? { ipoListed: IPO_DATE[code] } : {}) };
  });
  const t = Math.max(0, ...items.map((x) => x.t)), upd = t ? fmtTs(t) : "";
  const nSyr = items.filter((x) => x.cat === "Syariah").length;
  await out("saham-bei.json", JSON.stringify({ updated: upd, yldLabel: "Yield 12 bln", items }));
  await out("saham/bei/index.html", layout({
    title: "Daftar Saham Indonesia (BEI)",
    description: `Daftar lengkap ${items.length} saham yang tercatat di Bursa Efek Indonesia per ${all.period}: kode, nama emiten, tanggal listing, papan pencatatan, kapitalisasi pasar, status syariah, dan yield dividen.`,
    path: "/saham/bei/",
    body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/saham/">Saham</a> › <span>Daftar saham Indonesia</span></nav>
  <header class="page-head"><h1>🇮🇩 Daftar saham Indonesia</h1>
    <p class="lead">Seluruh <strong>${items.length} saham</strong> yang tercatat di Bursa Efek Indonesia per <strong>${esc(all.period)}</strong> — ${nSyr} di antaranya saham syariah. Cari kode atau nama, lalu saring berdasarkan sektor, status syariah, papan pencatatan, dan harga per lot.</p></header>
  ${sahamTabs("bei")}
  ${sahamForm(items, "Status syariah", "/saham-bei.json", { board: true, mcap: true })}
  <p class="sh-info"><span id="sh-count">${items.length} emiten</span>${upd ? ` · Harga per ${esc(upd)}` : ""}</p>
  <div id="sh-grid" class="sh-grid"></div>
  ${promoBox("saham")}
  <aside class="note"><strong>Catatan:</strong> sumber: ${esc(all.source)}. Status syariah mengacu pada <a href="/saham/syariah/">daftar saham syariah BEI</a> per ${esc(syrList.period)}. Kapitalisasi pasar = harga terakhir × jumlah saham tercatat. Harga IPO (disesuaikan stock split) baru tersedia untuk ${items.filter((x) => x.ipo).length} saham: IPO sejak e-IPO 2021 (lihat <a href="/saham/ipo/">daftar saham IPO</a>) dan IPO lama dari Statistik Pasar Modal OJK (harga = nilai emisi ÷ jumlah saham ditawarkan); sisanya dilengkapi bertahap. Harga dan dividen dari Yahoo Finance, bisa tertunda; saham yang sedang disuspensi atau tidak ada datanya ditampilkan tanpa harga. Bukan rekomendasi membeli atau menjual saham.</aside>
</div>
<script src="/assets/saham.js?v=${BUILD}" defer></script>`,
  }));
}
// Alamat lama kalender & /kalender-dividen/ → kalender tahun berjalan
for (const [from, to] of [[`saham/dividen-${CAL_YEAR}`, `/kalender-dividen/${CAL_YEAR}/`], ["kalender-dividen", `/kalender-dividen/${CAL_YEAR}/`]]) {
  await out(`${from}/index.html`, `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Kalender dividen ${CAL_YEAR}</title><link rel="canonical" href="${site.url}${to}"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=${to}"><script>location.replace("${to}" + location.search + location.hash)</script></head><body><p>Halaman ini pindah ke <a href="${to}">Kalender dividen ${CAL_YEAR}</a>.</p></body></html>`);
}

// ---------- Rekomendasi kartu kredit dari ketikan pembaca ----------
// Data diambil otomatis dari review kartu kredit (spesifikasi, kelebihan, kalkulator, promo).
const recCards = sortedReviews.filter((r) => r.category === "kartu-kredit" && !r.sample);
const jutaOf = (t) => {
  t = String(t || "");
  const mb = t.match(/Rp\s?(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\s*\/?\s*(?:per\s*)?(?:bulan|bln)/i);
  if (mb) return parseFloat(mb[1].replace(",", "."));
  const my = t.match(/Rp\s?(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\s*\/?\s*(?:per\s*)?(?:tahun|thn)/i);
  if (my) return parseFloat(my[1].replace(",", ".")) / 12;
  const m = t.match(/Rp\s?(\d+(?:[.,]\d+)?)\s*(?:juta|jt)/i);
  return m ? parseFloat(m[1].replace(",", ".")) : null;
};
const feeAfterFirst = (r) => {
  const t = r.specs["Iuran tahunan"] || r.price || "";
  if (/gratis selamanya|bebas iuran selamanya/i.test(t)) return 0;
  if (r.earn && Number(r.earn.fee) >= 0 && r.earn.fee !== undefined) return Number(r.earn.fee);
  const m = t.match(/lalu\s+Rp\s?([\d.]+)/i);
  return m ? Number(m[1].replace(/\./g, "")) : null;
};
const recData = recCards.map((r) => {
  const sp = r.specs, iuran = sp["Iuran tahunan"] || "";
  const lounge = sp["Lounge bandara"] || "";
  // Rate yang berlaku hari ini (deploy harian → otomatis berganti saat periode baru mulai) + perubahan terdekat
  const periods = [...(r.earn?.rates || [])].sort((a, b) => (a.from || "").localeCompare(b.from || ""));
  const rates = periods.filter((x) => !x.from || x.from <= today).pop() || periods[0] || null;
  const nextRate = periods.find((x) => x.from && x.from > today) || null;
  const issuer = (r.product.match(/\b(BCA|DBS|Maybank|Mandiri|BNI|BRI|CIMB|OCBC|UOB|HSBC|Citi|Permata|Danamon|Mega)\b/i) || [, /digibank/i.test(r.product) ? "DBS" : ""])[1];
  const welcome = promos.filter((p) => p.kind === "welcome" && !p.ended && !p.upcoming && p.reviews.includes(r.slug))
    .map((p) => ({ title: p.title, elig: p.eligibility ? ELIGIBILITY[p.eligibility].short : "", eligKey: p.eligibility || "", end: p.end }));
  return {
    slug: r.slug, name: r.product, url: `/review/${r.slug}/`, img: imgSrc(r.image, r.slug) || "", price: r.price,
    issuer: issuer ? issuer.toUpperCase() : "", network: sp["Jaringan"] || "",
    income: jutaOf(sp["Minimal penghasilan"]), incomeText: sp["Minimal penghasilan"] || "",
    fee: feeAfterFirst(r), feeText: iuran, freeFirst: /GRATIS SATU TAHUN PERTAMA/i.test(iuran + r.price),
    feeWaiver: /(bebas iuran|dihapuskan)[^.;]*transaksi/i.test(iuran) ? iuran : "",
    lounge: !!lounge && !/^(—|-|tidak)/i.test(lounge.trim()) && !/tidak gratis|dengan menukar|redeem/i.test(lounge), loungeText: lounge,
    miles: /miles/i.test(r.earn?.unit || "") ? "native" : r.earn && Number(r.earn.milesPerUnit) > 0 ? "convert" : "",
    cashback: /cashback/i.test(r.earn?.unit || "") || /cashback/i.test(sp["Cashback"] || "") && !/poin|reward|point/i.test(sp["Cashback"] || ""),
    auto: /\bKKI\b/.test(r.product),
    earn: r.earn ? { unit: r.earn.unit, valueRp: r.earn.valueRp ?? null, milesPerUnit: Number(r.earn.milesPerUnit) || 0, monthlyCap: Number(r.earn.monthlyCap) || 0, rates, next: nextRate ? { from: nextRate.from, note: r.earn.note || "" } : null } : null,
    pros: r.pros, cons: r.cons,
    text: [r.title, r.summary, ...r.pros, ...Object.entries(sp).map(([k, v]) => `${k}: ${v}`)].join(" \n ").toLowerCase(),
    welcome,
    contact: (cat("kartu-kredit").contacts || []).some((k) => k.company && issuer && k.company.toLowerCase() === issuer.toLowerCase()),
  };
});
await out("rekomendasi.json", JSON.stringify(recData));
if (recData.length) await out("rekomendasi/index.html", layout({
  title: "Rekomendasi Kartu Kredit Sesuai Kebutuhan",
  description: "Ketik kebiasaan belanja, penghasilan, dan keinginan Anda — kami carikan kartu kredit yang paling cocok dari review di situs ini.",
  path: "/rekomendasi/",
  body: `<article class="wrap article rec-page">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/kategori/kartu-kredit/">Kartu Kredit</a> › <span>Rekomendasi</span></nav>
  <header class="article-head"><h1>💡 Kartu kredit apa yang cocok untuk saya?</h1>
    <p class="lead">Ceritakan kebiasaan belanja, penghasilan, dan keinginan Anda dengan bahasa sehari-hari. Kami cocokkan dengan ${recData.length} kartu kredit yang sudah kami review.</p></header>
  <form id="rec-form" class="rec-form" autocomplete="off">
    <label for="rec-text">Ketik kebutuhan Anda</label>
    <textarea id="rec-text" rows="4" placeholder="Contoh: gaji 8 juta, sering belanja online dan tahun depan mau liburan ke Jepang. Belum punya kartu kredit BCA, maunya tanpa iuran tahunan."></textarea>
    <p class="rec-hint">Tambahkan cepat:</p>
    <div class="rec-chips">${[["🛒 Belanja online", "sering belanja online"], ["🇯🇵 Ke Jepang/Korea", "liburan ke Jepang"], ["🇸🇬 Ke Singapura", "sering ke Singapura"], ["✈️ Kumpulkan miles", "ingin kumpulkan miles"], ["🛋️ Lounge bandara", "butuh akses lounge bandara"], ["💸 Cashback", "suka cashback"], ["🆓 Tanpa iuran", "maunya tanpa iuran tahunan"], ["🔰 Kartu pertama", "ini kartu kredit pertama saya"], ["🛍️ Blibli & tiket.com", "sering belanja di Blibli dan pesan tiket.com"], ["🍽️ Restoran & hotel", "sering makan di restoran dan menginap di hotel"], ["⚽ Fans MU", "fans Manchester United"], ["📱 QRIS", "ingin bayar pakai QRIS"]].map(([l, t]) => `<button type="button" class="rec-chip" data-add="${esc(t)}">${l}</button>`).join("")}</div>
    <button type="submit" class="btn">Cari kartu yang cocok</button>
  </form>
  <div id="rec-out" aria-live="polite"></div>
  <aside class="note"><strong>Catatan:</strong> rekomendasi dibuat otomatis dari kata kunci ketikan Anda dan data review di ${esc(site.name)} — bersifat edukasi, bukan rekomendasi keuangan. Ketikan Anda tidak dikirim ke mana pun; semua diproses di browser Anda. Persetujuan dan limit kartu sepenuhnya keputusan bank — selalu cek syarat resmi penerbit.</aside>
</article>
<script src="/assets/rekomendasi.js?v=${BUILD}" defer></script>`,
}));
await out("kalkulator/index.html", layout({
  title: "Kalkulator Estimasi Poin Kartu Kredit",
  description: "Hitung perkiraan poin, Reward, dan miles per tahun dari kartu kredit berdasarkan pola belanja Anda.",
  path: "/kalkulator/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Kalkulator poin</span></nav>
  <header class="page-head"><h1>🧮 Kalkulator estimasi poin</h1>
    <p class="lead">Isi perkiraan belanja per bulan, lalu bandingkan perolehan poin, Reward, atau miles per tahun dari setiap kartu kredit.</p></header>
  <div class="rec-cta"><p>💡 Lebih suka bercerita? <strong>Ketik kebutuhan Anda</strong> dan dapatkan rekomendasi kartu.</p><a class="btn btn-sm" href="/rekomendasi/">Cari rekomendasi →</a></div>
  <form id="calc-form" class="calc-form" autocomplete="off">
    ${SPEND.map(([k, label, def]) => `<label class="calc-field"><span>${esc(label)}</span>
      <span class="calc-input"><em>Rp</em><input inputmode="numeric" name="${k}" data-default="${def}" value="${def ? def.toLocaleString("id-ID") : ""}" placeholder="0"></span><small>per bulan</small></label>`).join("")}
  </form>
  <div class="calc-tx" id="calc-tx">
    <span class="calc-tx-title">Frekuensi transaksi per bulan</span>
    <label><span>🛒 Online</span><input inputmode="numeric" name="txOnline" value="10" aria-label="Jumlah transaksi online per bulan"><small>kali</small></label>
    <label><span>🏪 Offline</span><input inputmode="numeric" name="txOffline" value="10" aria-label="Jumlah transaksi offline per bulan"><small>kali</small></label>
    <label class="calc-supp"><input type="checkbox" name="supp"> Saya juga memakai kartu tambahan untuk anggota keluarga</label>
    <small class="muted">Dipakai untuk syarat minimal transaksi, misalnya cashback yang baru cair setelah beberapa transaksi offline.</small>
  </div>
  <p class="calc-total muted" id="calc-total" aria-live="polite"></p>
  <section class="calc-own">
    <h2>💳 Punya beberapa kartu? Cari strategi terbaik</h2>
    <p class="muted">Centang kartu yang Anda punya. Kami pilihkan kartu terbaik untuk setiap kategori belanja.</p>
    <div class="calc-own-cards" id="calc-own" role="group" aria-label="Kartu yang saya punya"></div>
    <div class="calc-goal" role="radiogroup" aria-label="Tujuan">
      <span>Tujuan:</span>
      <label><input type="radio" name="calc-goal" value="rp" checked> Nilai Rupiah (Reward, poin, cashback)</label>
      <label><input type="radio" name="calc-goal" value="miles"> KrisFlyer miles</label>
    </div>
    <div id="calc-plan" aria-live="polite"></div>
  </section>
  <h2 class="section-title calc-h2">Perbandingan semua kartu</h2>
  <div class="table-scroll"><table class="compare calc-table" id="calc-table">
    <thead><tr><th scope="col">Kartu</th><th scope="col">Perolehan / tahun</th><th scope="col">Estimasi nilai</th><th scope="col">Iuran mulai tahun ke-2</th><th scope="col">Catatan</th></tr></thead>
    <tbody><tr><td colspan="5" class="muted">Memuat…</td></tr></tbody>
  </table></div>
  <aside class="note"><strong>Catatan:</strong> ini estimasi kasar. Belum memperhitungkan transaksi yang dikecualikan (tarik tunai, biaya kartu, kategori tertentu), batas maksimum, pembulatan per transaksi, maupun Welcome Bonus. Aturan perolehan bisa berubah — cek review dan situs resmi penerbit. Miles tidak dikonversi ke Rupiah karena nilainya bergantung pada cara penukaran.</aside>
  <noscript><p>Kalkulator memerlukan JavaScript.</p></noscript>
</div>`,
}));

await out("promo/index.html", layout({
  title: "Promo Berlaku",
  description: `Promo dan Welcome Bonus kartu kredit, reksa dana, dan produk lain yang sedang berlaku, dikurasi oleh ${site.name}.`,
  path: "/promo/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Promo</span></nav>
  <header class="page-head"><h1>🎁 Promo berlaku</h1><p class="lead">Promo yang sedang berjalan untuk produk yang kami review. Selalu cek syarat & ketentuan resmi sebelum memakai promo.</p></header>
  ${activePromos.some((p) => p.kind === "promo") ? `<div class="promo-grid">${activePromos.filter((p) => p.kind === "promo").map((p) => promoCard(p, { full: true })).join("")}</div>` : `<p class="empty">Belum ada promo yang berlaku.</p>`}
  ${activePromos.some((p) => p.kind === "welcome") ? `<section class="section"><h2 class="section-title">🎉 Welcome Bonus kartu baru</h2><p class="muted">Bonus untuk pemohon kartu baru. Perhatikan kelayakannya: <strong>NTB (New to Bank)</strong> berarti khusus yang belum pernah punya kartu kredit di bank penerbit sama sekali; <strong>NTC (New to Card)</strong> berarti khusus yang belum pernah punya kartu kredit jenis tersebut. Ketentuan sering berubah — cek syarat resmi sebelum mengajukan.</p><div class="promo-grid">${activePromos.filter((p) => p.kind === "welcome").map((p) => promoCard(p, { full: true })).join("")}</div></section>` : ""}
  ${promos.some((p) => p.upcoming) ? `<section class="section"><h2 class="section-title">⏳ Segera hadir</h2><div class="promo-grid">${promos.filter((p) => p.upcoming).map((p) => promoCard(p, { full: true })).join("")}</div></section>` : ""}
  ${promos.some((p) => p.ended) ? `<section class="section"><h2 class="section-title">🗄️ Promo berakhir</h2><p class="muted">Promo yang sudah lewat masa berlakunya, sebagai arsip.</p><div class="promo-grid">${promos.filter((p) => p.ended).reverse().slice(0, 30).map((p) => promoCard(p, { full: true })).join("")}</div></section>` : ""}
</div>`,
}));

const newsList = (list) => list.length ? `<ol class="news-list">${list.map((n) => {
  const c = n.category ? cat(n.category) : null;
  return `<li class="news-item${n.archived ? " is-archived" : ""}">
    <time datetime="${n.date}">${fmtDate(n.date)}</time>
    <div>
      ${c ? `<span class="chip">${c.icon} ${esc(c.name)}</span>` : ""}${n.archived ? ` <span class="chip">Arsip</span>` : ""}
      <h2>${newsLink(n, esc(n.title))}</h2>
      ${n.source ? `<p class="muted">Sumber: ${esc(n.source)}</p>` : ""}
    </div>
  </li>`;
}).join("")}</ol>` : "";
await out("berita/index.html", layout({
  title: "Berita Terkini",
  description: `Kabar terbaru seputar ${categories.map((c) => c.name.toLowerCase()).join(", ")} yang dibahas di ${site.name}.`,
  path: "/berita/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Berita terkini</span></nav>
  <header class="page-head"><h1>📰 Berita terkini</h1><p class="lead">Perubahan biaya, reward, dan produk baru yang berkaitan dengan review di ${esc(site.name)}.</p></header>
  ${newsList(news.filter((n) => !n.archived)) || `<p class="empty">Belum ada berita terkini.</p>`}
  ${news.some((n) => n.archived) ? `<section class="section news-archive"><h2 class="section-title">🗄️ Arsip</h2>
  <p class="muted">Berita yang sudah melewati masa tampil. Informasinya mungkin sudah tidak berlaku.</p>
  ${newsList(news.filter((n) => n.archived))}</section>` : ""}
</div>`,
}));

await out("cari/index.html", layout({
  title: "Cari", path: "/cari/", noindex: true,
  body: `<div class="wrap">
  <header class="page-head"><h1>Cari review & panduan</h1></header>
  <form class="hero-search" action="/cari/" role="search"><input id="q" type="search" name="q" placeholder="Ketik kata kunci…" aria-label="Cari" autofocus><button type="submit">Cari</button></form>
  <p id="search-status" class="muted" aria-live="polite"></p>
  <div id="results" class="grid"></div>
</div>`,
}));

await out("bandingkan/index.html", layout({
  title: "Bandingkan Produk",
  description: "Bandingkan kartu kredit, reksa dana, ponsel, router, dan produk lain secara berdampingan.",
  path: "/bandingkan/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Bandingkan</span></nav>
  <header class="page-head">
    <h1>⚖️ Bandingkan produk</h1>
    <p class="lead">Pilih 2–4 produk dari kategori yang sama, lalu lihat spesifikasi, kelebihan, dan kekurangannya berdampingan.</p>
  </header>
  <div id="cmp-app"><p class="muted">Memuat…</p></div>
  <noscript><p>Fitur perbandingan memerlukan JavaScript.</p></noscript>
</div>`,
}));

await out("404.html", layout({
  title: "Halaman tidak ditemukan", path: "/404.html", noindex: true,
  body: `<div class="wrap page-head center"><h1>404</h1><p class="lead">Halaman yang Anda cari tidak ada.</p><p><a class="btn" href="/">Kembali ke beranda</a></p></div>`,
}));

// data perbandingan
await out("compare.json", JSON.stringify({
  categories: categories.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, finance: c.group === "Keuangan" })),
  products: sortedReviews.map((r) => ({ slug: r.slug, cat: r.category, name: r.product, price: r.price,
    summary: r.summary, specs: r.specs, pros: r.pros, cons: r.cons, verdict: r.verdict, sample: !!r.sample, img: imgSrc(r.image, r.slug) })),
}));

// indeks pencarian
const index = [
  ...reviews.map((r) => ({ t: r.title, s: r.summary, u: `/review/${r.slug}/`, c: cat(r.category).name, i: cat(r.category).icon, p: r.price, k: [r.product, ...r.pros, ...r.cons].join(" ") })),
  ...guides.map((g) => ({ t: g.title, s: g.summary, u: `/panduan/${g.slug}/`, c: `Panduan · ${cat(g.category).name}`, i: "📘", k: g.body.join(" ") })),
];
await out("search.json", JSON.stringify(index));

// sitemap & robots
const urls = ["/", "/review/", "/rss/", "/panduan/", "/bandingkan/", "/kalkulator/", "/rekomendasi/", "/saham/", "/saham/lq45/", "/saham/idx30/", "/saham/idx80/", "/saham/idxhidiv20/", "/saham/kompas100/", "/saham/jii/", "/saham/idxbumn20/", "/kalender-dividen/2026/", "/kalender-libur-bursa/", "/saham/ipo/", "/saham/syariah/", "/saham/bei/", "/saham/sekuritas/", "/saham/delisting/", ...(promos.length ? ["/promo/"] : []), ...(news.length ? ["/berita/"] : []), ...pages.map((pg) => `/${pg.slug}/`),
  ...categories.map((c) => `/kategori/${c.slug}/`),
  ...reviews.map((r) => `/review/${r.slug}/`),
  ...guides.map((g) => `/panduan/${g.slug}/`)];
// ---------- RSS feed khusus review ----------
const xml = (t = "") => String(t).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]));
const rfc822 = (d) => new Date(d + "T08:00:00+07:00").toUTCString();
const feedItems = sortedReviews.filter((r) => !r.sample).slice(0, 30);
// Setiap catatan pemakaian juga jadi item RSS tersendiri, agar pelanggan lama tahu ada update
const updateItems = reviews.filter((r) => !r.sample).flatMap((r) => r.updates.map((u) => ({ r, u }))).sort((a, b) => b.u.date.localeCompare(a.u.date)).slice(0, 30);
const updateItem = ({ r, u }) => {
  const c = cat(r.category), url = `${site.url}/review/${r.slug}/#update-${u.date}`;
  const html = `${md(u.body, r.slug).replace(/src="\//g, `src="${site.url}/`)}\n<p><a href="${url}">Baca selengkapnya di ${esc(site.name)} →</a></p>`;
  return `  <item>
    <title>${xml(`Update ${r.product}${u.title ? `: ${u.title}` : ""}`)}</title>
    <link>${url}</link>
    <guid isPermaLink="true">${url}</guid>
    <pubDate>${rfc822(u.date)}</pubDate>
    <category>${xml(c.name)}</category>
    <dc:creator>${xml(site.author)}</dc:creator>
    <description>${xml(`Catatan pemakaian ${fmtDate(u.date)} untuk review ${r.title}`)}</description>
    <content:encoded><![CDATA[${html.replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>
  </item>`;
};
const feedItem = (r) => {
  const c = cat(r.category), url = `${site.url}/review/${r.slug}/`, img = imgSrc(r.image, r.slug);
  const html = `${img ? `<p><img src="${img.startsWith("http") ? img : site.url + img}" alt="${esc(r.product)}"></p>` : ""}
<p>${esc(r.summary)}</p>
${r.price ? `<p><strong>${esc(r.price)}</strong></p>` : ""}
<p><strong>Kelebihan:</strong></p><ul>${r.pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<p><strong>Kekurangan:</strong></p><ul>${r.cons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
<p><strong>Kesimpulan:</strong> ${esc(r.verdict)}</p>
<p><a href="${url}">Baca review lengkap di ${esc(site.name)} →</a></p>`;
  return `  <item>
    <title>${xml(r.title)}</title>
    <link>${url}</link>
    <guid isPermaLink="true">${url}</guid>
    <pubDate>${rfc822(r.date)}</pubDate>
    <category>${xml(c.name)}</category>
    <dc:creator>${xml(site.author)}</dc:creator>
    <description>${xml(r.summary)}</description>
    <content:encoded><![CDATA[${html.replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>${img ? `
    <enclosure url="${xml(img.startsWith("http") ? img : site.url + img)}" type="image/${/\.png$/i.test(img) ? "png" : /\.webp$/i.test(img) ? "webp" : "jpeg"}" length="0"/>` : ""}
  </item>`;
};
await out("review/feed.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel>
  <title>Review ${xml(site.name)}</title>
  <link>${site.url}/review/</link>
  <atom:link href="${site.url}/review/feed.xml" rel="self" type="application/rss+xml"/>
  <description>${xml(`Review produk terbaru dari ${site.name}: ${categories.map((c) => c.name.toLowerCase()).join(", ")}.`)}</description>
  <language>${xml(site.lang || "id")}</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  ${feedItems[0] ? `<pubDate>${rfc822(feedItems[0].date)}</pubDate>` : ""}
${[...feedItems.map((r) => [r.date, feedItem(r)]), ...updateItems.map((x) => [x.u.date, updateItem(x)])].sort((a, b) => b[0].localeCompare(a[0])).map((x) => x[1]).join("\n")}
</channel>
</rss>
`);

const feedUrl = `${site.url}/review/feed.xml`;
await out("rss/index.html", layout({
  title: "Langganan RSS Review", path: "/rss/",
  description: `Dapatkan review terbaru ${site.name} otomatis lewat aplikasi pembaca RSS.`,
  body: `<article class="wrap article">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/review/">Review</a> › <span>RSS</span></nav>
  <header class="article-head"><h1>📡 Langganan RSS review</h1>
    <p class="lead">Dapatkan setiap review baru ${esc(site.name)} secara otomatis di aplikasi pembaca RSS — tanpa perlu membuka situs.</p></header>
  <div class="rss-box">
    <label for="rss-url">Alamat feed</label>
    <div class="rss-row"><input id="rss-url" readonly value="${feedUrl}"><button type="button" class="btn btn-sm promo-copy" data-copy="${feedUrl}">Salin</button></div>
  </div>
  <div class="prose">
    <h2>Cara berlangganan</h2>
    <ol>
      <li>Salin alamat feed di atas.</li>
      <li>Buka aplikasi pembaca RSS, misalnya <a href="https://feedly.com/" rel="noopener" target="_blank">Feedly</a>, <a href="https://www.inoreader.com/" rel="noopener" target="_blank">Inoreader</a>, atau NetNewsWire.</li>
      <li>Pilih <strong>Tambah / Follow / Subscribe</strong>, lalu tempel alamat feed.</li>
    </ol>
    <p>Feed berisi ${feedItems.length} review terbaru lengkap dengan ringkasan, kelebihan, kekurangan, dan kesimpulan, ditambah setiap <strong>catatan pemakaian</strong> baru sebagai item tersendiri — jadi Anda tahu kalau review lama mendapat update. Konten contoh tidak ikut dimasukkan.</p>
  </div>
  <p><a class="btn btn-sm" href="https://feedly.com/i/subscription/feed/${encodeURIComponent(feedUrl)}" rel="noopener" target="_blank">Ikuti di Feedly ↗</a>
     <a class="btn btn-sm btn-ghost" href="https://www.inoreader.com/?add_feed=${encodeURIComponent(feedUrl)}" rel="noopener" target="_blank">Ikuti di Inoreader ↗</a></p>
</article>`,
}));

await out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => { const rv = reviews.find((r) => `/review/${r.slug}/` === u) || guides.find((g) => `/panduan/${g.slug}/` === u); const lm = rv ? rv.updated || rv.date : ""; return `  <url><loc>${site.url}${u}</loc>${lm ? `<lastmod>${lm}</lastmod>` : ""}</url>`; }).join("\n")}
</urlset>`);
await out("robots.txt", `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${site.url}/sitemap.xml\n`);

// ---------- halaman admin (Sveltia CMS) ----------
// Mengedit file di content/ lewat GitHub; setiap simpan = commit → situs ter-deploy ulang.
const CMS_VERSION = "0.265.1";
const catOptions = categories.map((c) => ({ label: `${c.icon} ${c.name}`, value: c.slug }));
const str = (name, label, extra = {}) => ({ name, label, widget: "string", ...extra });
const opt = { required: false };
const updatesField = { name: "updates", label: "Catatan pemakaian (update)", label_singular: "catatan", widget: "list", ...opt, summary: "{{fields.date}} · {{fields.title}}",
          hint: "Tambahkan pengalaman pemakaian atau informasi terbaru tanpa menimpa tulisan awal. Tampil bertanggal (terbaru di atas), memberi banner & tanda “Diperbarui”, dan (untuk review) masuk RSS.",
          fields: [{ name: "date", label: "Tanggal", widget: "datetime", format: "YYYY-MM-DD", time_format: false, default: "{{now}}" },
            str("title", "Judul singkat", { ...opt, hint: "Misalnya “Sebulan pemakaian” atau “Setelah update firmware”." }),
            { name: "body", label: "Isi catatan", widget: "markdown" }] };
const cmsConfig = {
  backend: {
    name: "github", repo: "qviu/umichael", branch: "main",
    commit_messages: {
      create: "Tambah {{collection}} “{{slug}}” lewat admin",
      update: "Perbarui {{collection}} “{{slug}}” lewat admin",
      delete: "Hapus {{collection}} “{{slug}}” lewat admin",
      uploadMedia: "Upload gambar “{{path}}” lewat admin",
      deleteMedia: "Hapus gambar “{{path}}” lewat admin",
    },
  },
  site_url: site.url,
  display_url: site.url,
  logo: { src: "/assets/favicon.svg" },
  media_folder: "content/images",
  public_folder: "/img",
  editor: { preview: false },
  collections: [
    {
      name: "reviews", label: "Review", label_singular: "review",
      folder: "content/reviews", extension: "json", format: "json", create: true, delete: true,
      identifier_field: "product", slug: "{{fields.category}}-{{slug}}",
      summary: "{{product}} · {{date}}",
      sortable_fields: ["date", "product", "category"],
      view_groups: [{ label: "Kategori", field: "category" }],
      fields: [
        str("title", "Judul artikel"),
        str("product", "Nama produk", { hint: "Dipakai juga untuk alamat halaman (URL) saat review baru dibuat." }),
        { name: "category", label: "Kategori", widget: "select", options: catOptions },
        { name: "date", label: "Tanggal", widget: "datetime", format: "YYYY-MM-DD", time_format: false, default: "{{now}}" },
        str("price", "Harga / iuran", { hint: "Tampil di kartu review, misalnya “Iuran tahunan Rp450.000”." }),
        { name: "image", label: "Foto utama", widget: "image", ...opt, hint: "JPG/PNG < 300 KB. Tutup nomor kartu, CVV, dan tanggal kedaluwarsa." },
        str("imageCaption", "Keterangan foto", opt),
        { name: "summary", label: "Ringkasan", widget: "text" },
        { name: "specs", label: "Spesifikasi", label_singular: "baris", widget: "list", summary: "{{fields.label}}: {{fields.value}}",
          hint: "Pakai nama baris yang sama untuk produk sekategori agar tabel perbandingan rapi.",
          fields: [str("label", "Nama"), str("value", "Isi")] },
        { name: "pros", label: "Kelebihan", label_singular: "kelebihan", widget: "list", field: str("item", "Kelebihan") },
        { name: "cons", label: "Kekurangan", label_singular: "kekurangan", widget: "list", field: str("item", "Kekurangan") },
        { name: "body", label: "Isi artikel", widget: "markdown", hint: "Gunakan Heading 2 untuk subjudul. Gambar bisa disisipkan di tengah artikel." },
        { name: "gallery", label: "Galeri", label_singular: "foto", widget: "list", ...opt, summary: "{{fields.caption}}",
          fields: [{ name: "file", label: "Foto", widget: "image" }, str("caption", "Keterangan", opt)] },
        updatesField,
        { name: "verdict", label: "Kesimpulan", widget: "text" },
        str("buyUrl", "Link beli (affiliate)", { ...opt, hint: "Opsional. Link Shopee/Tokopedia/dll. Menampilkan tombol beli + catatan afiliasi." }),
        str("buyLabel", "Teks tombol beli", { ...opt, hint: "Misalnya “Beli di Shopee”. Kosongkan untuk “Beli sekarang”." }),
        str("checked", "Data dicek per", { ...opt, hint: "Misalnya “November 2026”." }),
        { name: "threads", label: "Teks utas Threads", widget: "text", ...opt, hint: "Opsional. Pisahkan tiap postingan dengan baris berisi --- saja (maks. 500 karakter per postingan). Kosongkan agar dibuat otomatis." },
        str("threadsUrl", "Link postingan Threads", { ...opt, hint: "Link postingan Threads yang mempromosikan review ini. Pembaca diajak berdiskusi di sana." }),
        { name: "earn", label: "Aturan perolehan poin (kalkulator)", widget: "object", ...opt, collapsed: true,
          hint: "Opsional. Jika diisi, kartu ikut di /kalkulator/.",
          fields: [
            str("unit", "Satuan", { hint: "Misalnya “Reward BCA (Rp)”, “UnionPay Point”, “KrisFlyer miles”." }),
            { name: "valueRp", label: "Nilai 1 satuan dalam Rupiah", widget: "number", value_type: "float", ...opt, hint: "Kosongkan untuk miles (tidak dikonversi)." },
            { name: "fee", label: "Iuran tahunan mulai tahun ke-2 (Rp)", widget: "number", value_type: "int", ...opt },
            { name: "monthlyCap", label: "Batas perolehan per bulan (satuan)", widget: "number", value_type: "int", ...opt,
              hint: "Misalnya 300000 untuk cashback maksimal Rp300.000/bulan. Kosongkan jika tanpa batas." },
            { name: "supplementaryCap", label: "Tambahan batas jika ada kartu tambahan (satuan/bulan)", widget: "number", value_type: "int", ...opt,
              hint: "Misalnya 200000 jika kartu tambahan menambah batas cashback Rp200.000/bulan." },
            { name: "minTx", label: "Syarat minimal transaksi per bulan", widget: "object", ...opt, collapsed: true,
              hint: "Jika tidak terpenuhi, perolehan dianggap 0 di kalkulator.",
              fields: [{ name: "online", label: "Online (kali)", widget: "number", value_type: "int", ...opt },
                       { name: "offline", label: "Offline (kali)", widget: "number", value_type: "int", ...opt }] },
            { name: "milesPerUnit", label: "Konversi ke KrisFlyer miles per 1 satuan", widget: "number", value_type: "float", ...opt,
              hint: "Untuk mode “KrisFlyer miles” di kalkulator. Contoh: KrisFlyer card = 1; UnionPay = 0,1 (10 poin = 1 mile). Kosongkan jika tidak bisa." },
            { name: "note", label: "Catatan", widget: "text", ...opt },
            { name: "rates", label: "Perolehan per Rp1 juta belanja", label_singular: "periode", widget: "list",
              hint: "Isi satuan yang didapat per Rp1.000.000 belanja. Kosongkan kategori jika kartu tidak bisa dipakai di sana. Tambah periode baru untuk perubahan terjadwal.",
              summary: "mulai {{fields.from}}",
              fields: [
                { name: "from", label: "Berlaku mulai", widget: "datetime", format: "YYYY-MM-DD", time_format: false, ...opt, hint: "Kosongkan untuk periode awal." },
                ...SPEND.map(([k, label]) => ({ name: k, label, widget: "number", value_type: "float", ...opt })),
              ] },
          ] },
        { name: "sources", label: "Sumber", label_singular: "sumber", widget: "list", ...opt, summary: "{{fields.title}}",
          fields: [str("title", "Judul sumber"), str("url", "Link")] },
        { name: "sample", label: "Konten contoh (produk fiktif)", widget: "boolean", default: false },
        { name: "oldSlugs", label: "Alamat lama (pengalihan)", label_singular: "alamat", widget: "list", ...opt, field: str("slug", "Alamat lama"),
          hint: "Diisi otomatis saat alamat review diganti. Link lama /review/<alamat-lama>/ dialihkan ke halaman ini. Jangan dihapus." },
      ],
    },
    {
      name: "guides", label: "Panduan", label_singular: "panduan",
      folder: "content/guides", extension: "json", format: "json", create: true, delete: true,
      identifier_field: "title", slug: "{{slug}}", summary: "{{title}} · {{date}}",
      fields: [
        str("title", "Judul"),
        { name: "category", label: "Kategori", widget: "select", options: catOptions },
        { name: "date", label: "Tanggal", widget: "datetime", format: "YYYY-MM-DD", time_format: false, default: "{{now}}" },
        { name: "summary", label: "Ringkasan", widget: "text" },
        { name: "body", label: "Isi", widget: "markdown" },
        updatesField,
        str("threadsUrl", "Link postingan Threads", opt),
      ],
    },
    {
      name: "promos", label: "Promo", label_singular: "promo",
      folder: "content/promos", extension: "json", format: "json", create: true, delete: true,
      identifier_field: "title", slug: "{{slug}}", summary: "{{kind}} · {{title}} · s.d. {{end}}",
      sortable_fields: ["end", "title"],
      description: "Tampil di /promo/, di review produk terkait, dan di halaman kategorinya. Setelah tanggal berakhir, otomatis pindah ke “Promo berakhir”.",
      fields: [
        { name: "kind", label: "Jenis", widget: "select", default: "promo",
          options: [{ label: "🎁 Promo", value: "promo" }, { label: "🎉 Welcome Bonus (pemohon kartu baru)", value: "welcome" }],
          hint: "Welcome Bonus otomatis mengisi baris “Welcome Bonus” di spesifikasi & tabel perbandingan produk terkait." },
        { name: "eligibility", label: "Kelayakan Welcome Bonus", widget: "select", ...opt,
          options: [{ label: "NTB — belum punya hubungan apa pun dengan bank (tabungan, pinjaman, kartu kredit)", value: "ntb" }, { label: "NTC — belum pernah punya kartu kredit dari bank ini (boleh sudah punya tabungan)", value: "ntc" }, { label: "Pengajuan pertama kartu ini — boleh sudah punya kartu kredit lain dari bank yang sama", value: "first" }],
          hint: "Hanya untuk jenis Welcome Bonus. Kosongkan jika tidak disebutkan penerbit." },
        str("eligibilityNote", "Catatan kelayakan", { ...opt, hint: "Misalnya “Hanya untuk pengajuan kartu utama — tidak berlaku untuk kartu tambahan …”." }),
        str("title", "Judul", { hint: "Singkat. Contoh promo: “Bayar Rp1 untuk minuman Starbucks di bandara”. Contoh Welcome Bonus: “Hingga 10.000 KrisFlyer miles”." }),
        str("merchant", "Merchant / tempat", opt),
        str("issuer", "Bank / penerbit", { ...opt, hint: "Opsional. Jika promo tidak dipilihkan review tertentu, promo hanya menempel ke review yang namanya memuat bank ini (mis. “CIMB Niaga”). Kosongkan = semua review sekategori." }),
        { name: "category", label: "Kategori", widget: "select", options: catOptions, ...opt },
        { name: "reviews", label: "Produk terkait", widget: "select", multiple: true, ...opt,
          options: sortedReviews.map((r) => ({ label: `${cat(r.category)?.icon || ""} ${r.product}`, value: r.slug })),
          hint: "Promo tampil di review produk yang dipilih. Jika kosong, tampil di semua review kategori di atas." },
        { name: "start", label: "Mulai", widget: "datetime", format: "YYYY-MM-DD", time_format: false, ...opt, hint: "Opsional. Sebelum tanggal ini promo tampil sebagai “Segera hadir”." },
        { name: "end", label: "Berakhir", widget: "datetime", format: "YYYY-MM-DD", time_format: false, ...opt,
          hint: "Kosongkan jika berlaku hingga diubah penerbit (umum untuk Welcome Bonus)." },
        { name: "summary", label: "Ringkasan", widget: "text" },
        { name: "body", label: "Cara & syarat", widget: "markdown", ...opt },
        { name: "asPro", label: "Tampilkan sebagai kelebihan di review", widget: "boolean", default: true,
          hint: "Matikan untuk benefit kecil agar daftar kelebihan tidak terlalu panjang. Promo tetap tampil di kotak promo review." },
        { name: "featured", label: "Tampilkan di halaman depan", widget: "boolean", default: false, ...opt, hint: "Promo ini didahulukan di bagian “Promo berlaku” halaman depan." },
        str("code", "Kode promo", { ...opt, hint: "Opsional. Ditampilkan dengan tombol Salin, misalnya TAFF100." }),
        str("codeLabel", "Label kode", { ...opt, hint: "Kosongkan untuk “Kode promo”." }),
        str("link", "Link syarat & ketentuan resmi", opt),
        { name: "affiliate", label: "Link di atas adalah link afiliasi", widget: "boolean", default: false, ...opt, hint: "Aktifkan jika link mengarah ke link afiliasi Anda. Tombol diberi tanda afiliasi." },
        str("affiliateNote", "Keterangan afiliasi", { ...opt, hint: "Opsional. Kosongkan untuk “Link afiliasi — komisi tidak menambah harga untuk Anda.” Contoh untuk link undangan: “Link undangan — pengundang juga bisa mendapat hadiah.”" }),
        str("linkLabel", "Teks link", { ...opt, hint: "Misalnya “Syarat & ketentuan di BCA”." }),
      ],
    },
    {
      name: "news", label: "Berita terkini", label_singular: "berita",
      folder: "content/news", extension: "json", format: "json", create: true, delete: true,
      identifier_field: "title", slug: "{{fields.date}}-{{slug}}", summary: "{{date}} · {{title}}",
      sortable_fields: ["date", "title"],
      description: "Tampil di news ticker di bawah header (10 terbaru) dan di halaman /berita/.",
      fields: [
        str("title", "Judul berita", { hint: "Singkat, maksimal ±100 karakter." }),
        { name: "date", label: "Tanggal", widget: "datetime", format: "YYYY-MM-DD", time_format: false, default: "{{now}}" },
        { name: "category", label: "Kategori", widget: "select", options: catOptions, ...opt },
        str("link", "Link", { ...opt, hint: "Path di situs (misalnya /review/kartu-kredit-bca-unionpay/) atau URL berita lengkap." }),
        str("source", "Sumber", { ...opt, hint: "Misalnya “BCA” atau “Kontan”." }),
        { name: "until", label: "Tampil sampai", widget: "datetime", format: "YYYY-MM-DD", time_format: false, ...opt,
          hint: "Opsional. Setelah tanggal ini berita tidak tampil di ticker dan pindah ke bagian Arsip di /berita/ (dicek otomatis setiap hari)." },
      ],
    },
    {
      name: "pages", label: "Halaman", label_singular: "halaman",
      folder: "content/pages", extension: "json", format: "json", create: true, delete: true,
      identifier_field: "title", slug: "{{slug}}", summary: "{{title}}",
      fields: [
        str("title", "Judul", { hint: "Alamat halaman dibuat dari judul saat halaman baru dibuat, misalnya /kebijakan-privasi/." }),
        { name: "body", label: "Isi", widget: "markdown" },
        { name: "showInFooter", label: "Tampilkan di footer", widget: "boolean", default: true },
        str("footerLabel", "Teks di footer", { ...opt, hint: "Kosongkan untuk memakai judul." }),
        { name: "order", label: "Urutan di footer", widget: "number", value_type: "int", default: 10, ...opt },
      ],
    },
    {
      name: "settings", label: "Pengaturan", editor: { preview: false },
      files: [
        { name: "links", label: "Link pendek (michaelasia.com)", file: "content/links.json", format: "json",
          fields: [{ name: "links", label: "Link", label_singular: "link", widget: "list", summary: "/{{fields.code}} → {{fields.target}}",
            fields: [
              str("code", "Kode", { hint: "Huruf kecil, angka, tanda minus. Contoh: bca-jcb", pattern: ["^[a-z0-9]+(-[a-z0-9]+)*$", "Hanya huruf kecil, angka, dan tanda minus"] }),
              str("target", "Tujuan", { hint: "Path di michael.asia (contoh: /review/kartu-kredit-bca-jcb-black/) atau URL lengkap." }),
            ] }] },
        { name: "dividends", label: "Dividen manual (kalender)", file: "content/dividends.json", format: "json",
          fields: [{ name: "dividends", label: "Dividen", label_singular: "dividen", widget: "list", summary: "{{fields.code}} · cum {{fields.cum}} · ex {{fields.ex}} · Rp{{fields.amt}}",
            hint: "Untuk dividen yang sudah diumumkan tapi belum muncul di Yahoo Finance. Otomatis diabaikan begitu Yahoo mencatat dividen emiten itu di sekitar tanggal ex.",
            fields: [
              str("code", "Kode saham", { hint: "Contoh: ADRO" }),
              { name: "cum", label: "Cum date (pasar reguler)", widget: "datetime", format: "YYYY-MM-DD", time_format: false, required: false, hint: "Boleh dikosongkan: dihitung otomatis 1 hari bursa sebelum ex-date." },
              { name: "ex", label: "Tanggal ex-dividen (pasar reguler)", widget: "datetime", format: "YYYY-MM-DD", time_format: false },
              { name: "amt", label: "Dividen per lembar (Rp)", widget: "number", value_type: "float" },
              { name: "estimate", label: "Nilai masih perkiraan", widget: "boolean", default: false },
              str("type", "Jenis", { required: false, hint: "Contoh: Interim 2026, Final 2025" }),
              { name: "pay", label: "Tanggal pembayaran", widget: "datetime", format: "YYYY-MM-DD", time_format: false, required: false },
              str("note", "Catatan", { required: false }),
            ] }] },
        { name: "ipo", label: "Saham IPO sejak e-IPO", file: "content/data/ipo.json", format: "json",
          fields: [{ name: "note", label: "Catatan", widget: "text", required: false },
            { name: "items", label: "Saham IPO", label_singular: "saham", widget: "list", summary: "{{fields.listed}} · {{fields.code}} · Rp{{fields.ipo}}",
            hint: "Tambahkan emiten baru setelah listing. Harga IPO diisi harga penawaran awal (sebelum stock split); penyesuaian split dihitung otomatis.",
            fields: [
              str("code", "Kode saham"), str("name", "Nama emiten"),
              { name: "listed", label: "Tanggal listing", widget: "datetime", format: "YYYY-MM-DD", time_format: false },
              { name: "ipo", label: "Harga IPO (Rp/lembar)", widget: "number", value_type: "float", required: false },
              str("sector", "Sektor", { required: false }), str("board", "Papan pencatatan", { required: false }),
              str("former", "Nama lama (saat IPO)", { required: false, hint: "Isi jika emiten sudah berganti nama sejak IPO." }),
              { name: "uw", label: "Penjamin pelaksana emisi", widget: "list", required: false, hint: "Nama sekuritas tanpa “PT”, mis. Mandiri Sekuritas." },
            ] }] },
        { name: "ipolama", label: "Harga IPO sebelum 2021", file: "content/data/ipo-lama.json", format: "json",
          fields: [{ name: "note", label: "Catatan", widget: "text", required: false },
            { name: "items", label: "Saham", label_singular: "saham", widget: "list", summary: "{{fields.code}} · Rp{{fields.ipo}}",
            fields: [str("code", "Kode saham"), { name: "ipo", label: "Harga IPO (Rp/lembar, sebelum split)", widget: "number", value_type: "int" },
              str("nameIpo", "Nama saat IPO", { required: false }), str("listedIpo", "Tanggal IPO asli (YYYY-MM-DD)", { required: false, hint: "Isi jika tanggal listing di Daftar Saham BEI bukan tanggal IPO (mis. relisting)." }), str("src", "Sumber", { required: false }),
              { name: "splitUnknown", label: "Riwayat split belum lengkap", widget: "boolean", required: false, hint: "Centang agar kinerja sejak IPO tidak ditampilkan." }, { name: "splitExtra", label: "Faktor split tambahan", widget: "number", value_type: "float", required: false, hint: "Untuk split lama yang tidak tercatat di Yahoo Finance, mis. 4 untuk dua kali split 1:2." }, str("splitNote", "Keterangan split tambahan", { required: false }), { name: "uw", label: "Penjamin emisi IPO", widget: "list", required: false }] }] },
        { name: "sekuritas", label: "Daftar sekuritas", file: "content/data/sekuritas.json", format: "json",
          fields: [str("name", "Nama"), str("period", "Per tanggal", { required: false }), str("source", "Sumber"),
            { name: "items", label: "Sekuritas", label_singular: "sekuritas", widget: "list", summary: "{{fields.code}} · {{fields.name}}",
            fields: [str("code", "Kode broker"), str("name", "Nama perusahaan"), str("app", "Aplikasi trading", { required: false }),
              { name: "license", label: "Izin usaha", widget: "select", multiple: true, options: ["Perantara Pedagang Efek", "Penjamin Emisi Efek", "Manajer Investasi"] }] }] },
        { name: "sahambei", label: "Daftar saham BEI", file: "content/data/saham-bei.json", format: "json",
          fields: [str("name", "Nama"), str("period", "Per tanggal"), str("source", "Sumber"),
            { name: "items", label: "Saham", label_singular: "saham", widget: "list", summary: "{{fields.code}} · {{fields.board}}",
            hint: "Tambahkan emiten baru setelah listing; hapus yang delisting.",
            fields: [str("code", "Kode saham"), str("name", "Nama emiten"), str("sector", "Sektor", { required: false }),
              { name: "listed", label: "Tanggal listing", widget: "datetime", format: "YYYY-MM-DD", time_format: false },
              { name: "shares", label: "Jumlah saham tercatat", widget: "number", value_type: "int" },
              { name: "board", label: "Papan pencatatan", widget: "select", options: ["Utama", "Pengembangan", "Akselerasi", "Ekonomi Baru", "Pemantauan Khusus"] }] }] },
        { name: "syariah", label: "Daftar saham syariah", file: "content/data/syariah.json", format: "json",
          fields: [str("name", "Nama"), str("period", "Per tanggal", { hint: "Mis. 1 Desember 2026" }), str("source", "Sumber"),
            { name: "note", label: "Catatan", widget: "text", required: false },
            { name: "items", label: "Saham syariah", label_singular: "saham", widget: "list", summary: "{{fields.code}} · {{fields.ket}}",
            hint: "Perbarui setiap BEI/OJK menerbitkan daftar baru (biasanya Juni dan Desember).",
            fields: [str("code", "Kode saham"), str("name", "Nama emiten"), str("sector", "Sektor", { required: false }),
              { name: "ket", label: "Keterangan", widget: "select", options: ["ISSI", "HSC", "Akselerasi"] }] }] },
        { name: "categories", label: "Kategori", file: "content/categories.json", format: "json",
          fields: [{ name: "categories", label: "Kategori", label_singular: "kategori", widget: "list", summary: "{{fields.icon}} {{fields.name}}",
            fields: [
              str("slug", "Kode (URL)", { hint: "Jangan diubah untuk kategori yang sudah punya review." }),
              str("name", "Nama"), str("icon", "Ikon (emoji)"),
              { name: "group", label: "Kelompok", widget: "select", options: ["Keuangan", "Teknologi", "Lainnya"] },
              { name: "affiliate", label: "Mengandung link afiliasi", widget: "boolean", default: false,
                hint: "Jika aktif, catatan pengungkapan afiliasi tampil di halaman kategori, review, dan panduan kategori ini." },
              { name: "intro", label: "Deskripsi", widget: "text" },
              str("promoTitle", "Promo/referral: judul", { ...opt, hint: "Opsional. Kotak promo tampil di halaman kategori, review, dan panduan kategori ini." }),
              { name: "promoText", label: "Promo/referral: teks", widget: "text", ...opt },
              str("promoLabel", "Promo/referral: label kode", { ...opt, hint: "Misalnya “Kode referral Bibit”." }),
              str("promoCode", "Promo/referral: kode", opt),
              str("promoUrl", "Promo/referral: link", opt),
              str("promoButton", "Promo/referral: teks tombol", opt),
              str("contactsTitle", "Kontak marketing: judul", { ...opt, hint: "Misalnya “Ingin mengajukan? Hubungi marketing”." }),
              { name: "contacts", label: "Kontak marketing", label_singular: "kontak", widget: "list", ...opt,
                summary: "{{fields.name}} · {{fields.company}}",
                hint: "Tampil di halaman kategori & setiap review kategori ini. Pastikan marketing setuju nomornya ditampilkan.",
                fields: [
                  str("name", "Nama"),
                  str("company", "Bank / perusahaan", { ...opt, hint: "Misalnya “BCA”. Marketing yang cocok dengan produk tampil paling atas di review." }),
                  str("area", "Area / kota", opt),
                  str("whatsapp", "Nomor WhatsApp", { hint: "Contoh: 0812xxxx atau +62812xxxx" }),
                  str("note", "Catatan singkat", { ...opt, hint: "Misalnya “Melayani seluruh Indonesia”." }),
                  { name: "reviews", label: "Tampil di review", widget: "select", multiple: true, ...opt,
                    options: sortedReviews.map((r) => ({ label: `${cat(r.category)?.icon || ""} ${r.product}`, value: r.slug })),
                    hint: "Opsional. Jika dipilih, marketing hanya tampil di review ini. Jika kosong: dicocokkan dari nama bank; jika bank juga kosong, tampil di semua review kategori." },
                ] },
            ] }] },
        { name: "site", label: "Info situs", file: "content/site.json", format: "json",
          fields: [str("name", "Nama situs"), str("url", "Alamat situs"), str("tagline", "Slogan"),
            { name: "description", label: "Deskripsi", widget: "text" }, str("author", "Penulis"), str("email", "Email kontak"),
            str("lang", "Bahasa"), str("shortDomain", "Domain link pendek"),
            str("threads", "Profil Threads", { ...opt, hint: "Misalnya https://www.threads.com/@michaelasia" }),
            { name: "badges", label: "Lencana di footer", label_singular: "lencana", widget: "list", ...opt, summary: "{{fields.alt}}",
              hint: "Tampil di pojok kiri bawah footer, di atas garis copyright.",
              fields: [{ name: "image", label: "Gambar", widget: "image" }, str("url", "Link", opt), str("alt", "Nama / teks alternatif")] },
            str("trakteerUrl", "Halaman Trakteer", { ...opt, hint: "Misalnya https://trakteer.id/namaanda/tip — menampilkan banner dukungan di beranda (desktop). Kosongkan untuk menyembunyikan." }),
            str("counterUrl", "URL counter pengunjung", { ...opt, hint: "Alamat Cloudflare Worker counter, misalnya https://michael-asia-counter.<akun>.workers.dev. Kosongkan untuk mematikan counter." })] },
      ],
    },
  ],
};
await out("admin/config.yml", JSON.stringify(cmsConfig, null, 2)); // JSON adalah YAML yang valid
await out("admin/index.html", `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin · ${esc(site.name)}</title>
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
</head>
<body>
<script src="https://unpkg.com/@sveltia/cms@${CMS_VERSION}/dist/sveltia-cms.js"></script>
</body>
</html>`);

for (const w of imgWarn) console.warn(`⚠ ${w}`);
console.log(`✔ Build selesai: ${urls.length + 2} halaman → dist/`);
