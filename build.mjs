// Generator situs statis Michael.asia — tanpa dependensi.
// Jalankan: node build.mjs   → hasil di folder dist/
import { mkdir, writeFile, rm, cp, readdir, stat } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { site, categories, reviews, guides } from "./content/data.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "dist");
const YEAR = new Date().getFullYear();

// ---------- util ----------
const esc = (s = "") =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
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
const md = (lines, where = "") =>
  lines.map((l) => {
    if (l.startsWith("## ")) return `<h2>${inline(l.slice(3))}</h2>`;
    const m = l.match(/^!\[(.*?)\]\((.+?)\)$/);
    if (m) return figure(m[2], m[1], where);
    return `<p>${inline(l)}</p>`;
  }).join("\n");
const byDate = (a, b) => b.date.localeCompare(a.date);
const cat = (slug) => categories.find((c) => c.slug === slug);
const fmtDate = (d) =>
  new Date(d + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const stars = (r) =>
  `<span class="stars" role="img" aria-label="Rating ${r} dari 5"><span class="stars-fill" style="width:${(r / 5) * 100}%"></span></span><b class="score">${r.toFixed(1)}</b>`;

const sortedReviews = [...reviews].sort(byDate);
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
<link rel="stylesheet" href="/assets/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ""}
</head>
<body>
<a class="skip" href="#main">Lewati ke konten</a>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/">michael<span class="dot">.</span><span class="tld">asia</span></a>
    <form class="search" action="/cari/" role="search">
      <input type="search" name="q" placeholder="Cari review…" aria-label="Cari review">
    </form>
    <button class="menu-btn" aria-expanded="false" aria-controls="nav" aria-label="Menu">☰</button>
  </div>
  <nav id="nav" class="wrap nav"><a href="/review/"${path === "/review/" ? ' aria-current="page"' : ""}>⭐ Semua Review</a>${nav}<a href="/bandingkan/"${path.startsWith("/bandingkan") ? ' aria-current="page"' : ""}>⚖️ Bandingkan</a></nav>
</header>
<main id="main">
${body}
</main>
<div id="cmp-tray" class="cmp-tray" hidden></div>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <a class="logo" href="/">michael<span class="dot">.</span><span class="tld">asia</span></a>
      <p>${esc(site.tagline)}</p>
    </div>
    <div>
      <h3>Keuangan</h3>
      ${categories.filter((c) => c.group === "Keuangan").map((c) => `<a href="/kategori/${c.slug}/">${c.name}</a>`).join("")}
    </div>
    <div>
      <h3>Teknologi</h3>
      ${categories.filter((c) => c.group === "Teknologi").map((c) => `<a href="/kategori/${c.slug}/">${c.name}</a>`).join("")}
    </div>
    <div>
      <h3>Michael.asia</h3>
      <a href="/bandingkan/">Bandingkan produk</a><a href="/tentang/">Tentang</a><a href="/disclaimer/">Disclaimer</a><a href="mailto:${site.email}">Kontak</a>
    </div>
  </div>
  <div class="wrap fine">© ${YEAR} ${esc(site.name)}. Konten bersifat informasi, bukan nasihat keuangan.</div>
</footer>
<script src="/assets/app.js" defer></script>
</body>
</html>`;
}

// ---------- komponen ----------
const cmpBtn = (r, cls = "") =>
  `<button type="button" class="cmp-btn ${cls}" data-slug="${r.slug}" data-cat="${r.category}" data-name="${esc(r.product)}" aria-pressed="false">+ Bandingkan</button>`;
const sampleBadge = (r) => (r.sample ? `<span class="badge badge-sample" title="Konten contoh — ganti dengan review asli">Contoh</span>` : "");
const card = (r) => {
  const c = cat(r.category);
  return `<article class="card" data-cat="${r.category}" data-rating="${r.rating}" data-date="${r.date}" data-name="${esc(r.product.toLowerCase())}" data-sample="${r.sample ? 1 : 0}">
  <a class="card-link" href="/review/${r.slug}/">
    ${(() => { const src = imgSrc(r.image, r.slug); return src ? `<div class="card-img"><img src="${src}" alt="" loading="lazy" decoding="async"></div>` : ""; })()}
    <div class="card-top"><span class="chip">${c.icon} ${c.name}</span>${sampleBadge(r)}</div>
    <h3>${esc(r.title)}</h3>
    <p>${esc(r.summary)}</p>
    <div class="card-meta">${stars(r.rating)}<span class="price">${esc(r.price)}</span></div>
  </a>
  ${cmpBtn(r)}
</article>`;
};
const guideCard = (g) => `<article class="card card-guide">
  <a class="card-link" href="/panduan/${g.slug}/">
    <div class="card-top"><span class="chip">📘 Panduan · ${cat(g.category).name}</span></div>
    <h3>${esc(g.title)}</h3>
    <p>${esc(g.summary)}</p>
    <div class="card-meta"><time datetime="${g.date}">${fmtDate(g.date)}</time></div>
  </a>
</article>`;
const isFinance = (slug) => cat(slug).group === "Keuangan";
const financeNote = `<aside class="note"><strong>Penting:</strong> informasi ini bersifat edukasi dan bukan rekomendasi untuk membeli produk keuangan tertentu. Biaya, bunga, dan syarat dapat berubah; selalu cek dokumen resmi (RIPLAY, prospektus, fund fact sheet) dan pastikan produk diawasi OJK. Kinerja masa lalu tidak menjamin kinerja masa depan.</aside>`;

// ---------- halaman ----------
function homePage() {
  const catTiles = categories.map((c) => {
    const n = reviews.filter((r) => r.category === c.slug).length;
    return `<a class="tile" href="/kategori/${c.slug}/"><span class="tile-icon">${c.icon}</span><span class="tile-name">${c.name}</span><span class="tile-count">${n} review</span></a>`;
  }).join("");
  const top = [...reviews].sort((a, b) => b.rating - a.rating).slice(0, 3);
  return layout({
    path: "/",
    jsonld: { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: site.url,
      potentialAction: { "@type": "SearchAction", target: `${site.url}/cari/?q={q}`, "query-input": "required name=q" } },
    body: `
<section class="hero">
  <div class="wrap">
    <p class="eyebrow">Review independen untuk pembaca Indonesia</p>
    <h1>Pilih produk yang tepat, tanpa bingung.</h1>
    <p class="lead">${esc(site.description)}</p>
    <form class="hero-search" action="/cari/" role="search">
      <input type="search" name="q" placeholder="Contoh: kartu kredit cashback, router mesh…" aria-label="Cari">
      <button type="submit">Cari</button>
    </form>
  </div>
</section>
<section class="wrap section">
  <h2 class="section-title">Kategori</h2>
  <div class="tiles">${catTiles}</div>
</section>
<section class="wrap section">
  <h2 class="section-title">Rating tertinggi</h2>
  <div class="grid">${top.map(card).join("")}</div>
</section>
<section class="wrap section">
  <div class="section-head"><h2 class="section-title">Review terbaru</h2><a class="more" href="/review/">Semua review (${reviews.length}) →</a></div>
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
    <thead><tr><th scope="col">Produk</th><th scope="col">Rating</th>${keys.map((k) => `<th scope="col">${esc(k)}</th>`).join("")}</tr></thead>
    <tbody>${list.map((r) => `<tr><th scope="row"><a href="/review/${r.slug}/">${esc(r.product)}</a></th><td>${r.rating.toFixed(1)}</td>${keys.map((k) => `<td>${esc(r.specs[k] ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody>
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
  ${isFinance(c.slug) ? financeNote : ""}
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
    reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
    author: { "@type": "Person", name: site.author },
    datePublished: r.date, name: r.title, reviewBody: r.summary,
  };
  return layout({
    title: r.title, description: r.summary, path: `/review/${r.slug}/`, jsonld, image: imgSrc(r.image, r.slug),
    body: `
<article class="wrap article">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <a href="/review/">Review</a> › <a href="/kategori/${c.slug}/">${c.name}</a> › <span>${esc(r.product)}</span></nav>
  ${r.sample ? `<div class="note note-sample">Ini <strong>konten contoh</strong> dengan produk fiktif. Ganti di <code>content/data.mjs</code>.</div>` : ""}
  <header class="article-head">
    <span class="chip">${c.icon} ${c.name}</span>
    <h1>${esc(r.title)}</h1>
    <p class="byline">Oleh ${esc(site.author)} · <time datetime="${r.date}">${fmtDate(r.date)}</time></p>
  </header>
  ${r.image ? figure(r.image, r.imageCaption, r.slug, "fig-hero") : ""}
  <div class="scorebox">
    <div class="scorebox-main">
      <div class="big-score">${r.rating.toFixed(1)}<small>/5</small></div>
      ${stars(r.rating)}
    </div>
    <div class="scorebox-info">
      <p class="product-name">${esc(r.product)}</p>
      <p class="price">${esc(r.price)}</p>
      <p>${esc(r.summary)}</p>
      ${cmpBtn(r, "cmp-btn-lg")}
    </div>
  </div>
  <div class="proscons">
    <div class="pros"><h2>👍 Kelebihan</h2><ul>${r.pros.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
    <div class="cons"><h2>👎 Kekurangan</h2><ul>${r.cons.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div>
  </div>
  <div class="prose">${md(r.body, r.slug)}</div>
  ${r.gallery?.length ? `<section class="gallery"><h2>Galeri</h2><div class="gallery-grid">${r.gallery.map(([f, cap]) => figure(f, cap, r.slug)).join("")}</div></section>` : ""}
  <section class="specs">
    <h2>Spesifikasi & detail</h2>
    <table><tbody>${Object.entries(r.specs).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
  </section>
  <section class="verdict"><h2>Kesimpulan</h2><p>${esc(r.verdict)}</p></section>
  ${r.sources?.length ? `<section class="sources"><h2>Sumber</h2>${r.checked ? `<p class="muted">Data dicek per ${esc(r.checked)}. Biaya dan fasilitas dapat berubah — selalu cek situs resmi penerbit.</p>` : ""}<ul>${r.sources.map(([t, u]) => `<li><a href="${esc(u)}" rel="nofollow noopener" target="_blank">${esc(t)}</a></li>`).join("")}</ul></section>` : ""}
  ${isFinance(r.category) ? financeNote : ""}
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
    <p class="byline">Oleh ${esc(site.author)} · <time datetime="${g.date}">${fmtDate(g.date)}</time></p>
  </header>
  <p class="lead">${esc(g.summary)}</p>
  <div class="prose">${md(g.body, g.slug)}</div>
  ${isFinance(g.category) ? financeNote : ""}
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
for (const g of guides) await out(`panduan/${g.slug}/index.html`, guidePage(g));

// ---------- indeks review & panduan ----------
const realCount = reviews.filter((r) => !r.sample).length;
await out("review/index.html", layout({
  title: "Semua Review Produk",
  description: `Kumpulan ${reviews.length} review produk di ${site.name}: kartu kredit, reksa dana, ponsel, router, laptop, dan audio.`,
  path: "/review/",
  body: `<div class="wrap">
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Beranda</a> › <span>Review</span></nav>
  <header class="page-head">
    <h1>⭐ Semua review</h1>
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
          <option value="date">Terbaru</option>
          <option value="rating">Rating tertinggi</option>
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

await out("tentang/index.html", simplePage("/tentang/", "Tentang Michael.asia", `
<p>${esc(site.name)} adalah situs info dan review produk untuk pembaca Indonesia — mulai dari produk keuangan seperti kartu kredit dan reksa dana, sampai gadget seperti ponsel, router, laptop, dan perangkat audio.</p>
<h2>Prinsip kami</h2>
<p><strong>Independen.</strong> Penilaian tidak dipengaruhi oleh pihak mana pun. Jika ada tautan afiliasi atau produk pinjaman dari produsen, kami akan menyebutkannya dengan jelas di artikel.</p>
<p><strong>Jelas.</strong> Bahasa sederhana, tabel yang mudah dibandingkan, serta kelebihan dan kekurangan yang jujur.</p>
<p><strong>Diperbarui.</strong> Harga dan syarat produk berubah; kami mencantumkan tanggal di setiap review.</p>
<h2>Kontak</h2>
<p>Saran, koreksi, atau kerja sama: <a href="mailto:${site.email}">${site.email}</a>.</p>`));

await out("disclaimer/index.html", simplePage("/disclaimer/", "Disclaimer", `
<p>Seluruh konten di ${esc(site.name)} disediakan untuk tujuan informasi dan edukasi, dan <strong>bukan merupakan nasihat keuangan, investasi, hukum, atau pajak</strong>.</p>
<h2>Produk keuangan</h2>
<p>Informasi tentang kartu kredit, reksa dana, dan produk keuangan lain dapat berubah sewaktu-waktu. Selalu periksa dokumen resmi penerbit atau manajer investasi (RIPLAY, prospektus, fund fact sheet) dan pastikan produk serta penjualnya terdaftar dan diawasi Otoritas Jasa Keuangan (OJK). Investasi mengandung risiko; kinerja masa lalu tidak menjamin kinerja masa depan.</p>
<h2>Harga & spesifikasi</h2>
<p>Harga dan spesifikasi produk teknologi bersifat perkiraan pada tanggal artikel ditulis dan dapat berbeda di toko.</p>
<h2>Tautan afiliasi</h2>
<p>Beberapa tautan mungkin merupakan tautan afiliasi. Kami dapat menerima komisi tanpa biaya tambahan bagi Anda, dan hal ini tidak memengaruhi penilaian kami.</p>`));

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
  products: sortedReviews.map((r) => ({ slug: r.slug, cat: r.category, name: r.product, rating: r.rating, price: r.price,
    summary: r.summary, specs: r.specs, pros: r.pros, cons: r.cons, verdict: r.verdict, sample: !!r.sample, img: imgSrc(r.image, r.slug) })),
}));

// indeks pencarian
const index = [
  ...reviews.map((r) => ({ t: r.title, s: r.summary, u: `/review/${r.slug}/`, c: cat(r.category).name, i: cat(r.category).icon, r: r.rating, p: r.price, k: [r.product, ...r.pros, ...r.cons].join(" ") })),
  ...guides.map((g) => ({ t: g.title, s: g.summary, u: `/panduan/${g.slug}/`, c: `Panduan · ${cat(g.category).name}`, i: "📘", k: g.body.join(" ") })),
];
await out("search.json", JSON.stringify(index));

// sitemap & robots
const urls = ["/", "/review/", "/panduan/", "/bandingkan/", "/tentang/", "/disclaimer/",
  ...categories.map((c) => `/kategori/${c.slug}/`),
  ...reviews.map((r) => `/review/${r.slug}/`),
  ...guides.map((g) => `/panduan/${g.slug}/`)];
await out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${site.url}${u}</loc></url>`).join("\n")}
</urlset>`);
await out("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);

for (const w of imgWarn) console.warn(`⚠ ${w}`);
console.log(`✔ Build selesai: ${urls.length + 2} halaman → dist/`);
