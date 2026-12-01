// Generator carousel Instagram dari data review.
// Pakai:  node instagram.mjs <slug-review>            → slide persegi 1080×1080 (default)
//         node instagram.mjs <slug-review> --portrait → slide 1080×1350 (4:5)
// Hasil:  instagram/<slug>/slide-1.jpg … slide-5.jpg, story.jpg (1080×1920, 9:16), caption.txt,
//         whatsapp-status.jpg (1080×1920) + whatsapp-status.txt (teks keterangan status),
//         threads.txt (utas Threads, lihat threads.mjs)
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { site, categories, reviews } from "./content/data.mjs";
import { links, shortDomain } from "./content/links.mjs";
import { writeThreads } from "./threads.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const slug = process.argv.slice(2).find((a) => !a.startsWith("--"));
const PORTRAIT = process.argv.includes("--portrait");
const H = PORTRAIT ? 1350 : 1080;
const r = reviews.find((x) => x.slug === slug);
if (!r) {
  console.error(`Pakai: node instagram.mjs <slug>\nSlug tersedia:\n  ${reviews.map((x) => x.slug).join("\n  ")}`);
  process.exit(1);
}
const cat = categories.find((c) => c.slug === r.category);
const finance = cat.group === "Keuangan";
const affiliate = !!cat.affiliate || !!r.buyUrl;
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// link pendek ke review ini (kalau ada di content/links.mjs)
const code = Object.keys(links).find((k) => links[k].split(/[?#]/)[0] === `/review/${r.slug}/`);
const shortUrl = code ? `${new URL(shortDomain).host}/${code}` : `${new URL(site.url).host}/review/${r.slug}`;

// gambar produk sebagai data URI
let img = "";
if (r.image && !/^https?:/.test(r.image)) {
  const ext = extname(r.image).slice(1).toLowerCase();
  const mime = { jpg: "jpeg", jpeg: "jpeg", png: "png", webp: "webp", svg: "svg+xml", avif: "avif", gif: "gif" }[ext];
  img = `data:image/${mime};base64,${(await readFile(join(ROOT, "content", "images", r.image))).toString("base64")}`;
}
// Versi kartu berlatar transparan (nama-file-card.webp/png) → kartu "mengambang" tanpa kotak
let cutout = "";
if (r.image && !/^https?:/.test(r.image)) {
  const base = r.image.replace(/\.[^.]+$/, "");
  for (const ext of ["webp", "png"]) {
    try { cutout = `data:image/${ext};base64,${(await readFile(join(ROOT, "content", "images", `${base}-card.${ext}`))).toString("base64")}`; break; } catch {}
  }
}
const heroHtml = cutout ? `<div class="hero-card"><img src="${cutout}" alt=""></div>` : img ? `<div class="hero"><img src="${img}"></div>` : "";

const specs = Object.entries(r.specs).filter(([, v]) => v && !/^—/.test(v.trim()) && !/konfirmasi|cek promo/i.test(v)).slice(0, 6);
const TOTAL = 5;

const css = `
@import url("https://fonts.googleapis.com/css2?family=Lilita+One&family=Inter:wght@400;500;600;700;800&display=swap");
* { box-sizing: border-box; margin: 0; }
html, body { width: 1080px; height: ${H}px; }
body { font-family: Inter, system-ui, sans-serif; color: #f3f1e6; overflow: hidden;
  background: radial-gradient(120% 90% at 90% 0%, #3b7354 0%, #264d38 42%, #1a3626 100%); }
.slide { position: relative; width: 1080px; height: ${H}px; padding: 92px 88px 0; display: flex; flex-direction: column; }
.top { display: flex; justify-content: space-between; align-items: center; }
.logo { font: 400 46px/1 "Lilita One"; color: #ddd65c; letter-spacing: .5px; }
.logo b { color: #e35fb8; font-weight: 400; } .logo i { color: #f3f1e6; font-style: normal; }
.pill { font: 600 26px/1 Inter; background: rgb(255 255 255 / .1); border: 2px solid rgb(255 255 255 / .18); padding: 14px 24px; border-radius: 999px; }
.eyebrow { font: 700 28px/1 Inter; letter-spacing: 5px; text-transform: uppercase; color: #ddd65c; margin-top: 70px; }
.eyebrow::before { content: "♥  "; color: #e35fb8; }
h1 { font: 400 118px/1.02 "Lilita One"; color: #ddd65c; margin-top: 26px; letter-spacing: .5px; }
h2 { font: 400 92px/1.05 "Lilita One"; color: #ddd65c; margin-top: 22px; }
.sub { font: 500 40px/1.35 Inter; color: rgb(243 241 230 / .88); margin-top: 26px; }
.hero { margin-top: 44px; border-radius: 36px; overflow: hidden; height: 470px; box-shadow: 0 30px 60px rgb(0 0 0 / .35); }
.hero img { width: 100%; height: 100%; object-fit: cover; }
.hero-card { margin-top: 40px; height: 500px; display: flex; align-items: center; justify-content: center; }
.hero-card img { max-width: 94%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 28px 36px rgb(0 0 0 / .45)) drop-shadow(0 4px 8px rgb(0 0 0 / .25)); }
.score { display: flex; align-items: center; gap: 22px; margin-top: 40px; }
.score .big { font: 400 92px/1 "Lilita One"; color: #ddd65c; } .score .big small { font-size: 40px; color: rgb(243 241 230 / .7); }
.stars { font-size: 46px; letter-spacing: 6px; position: relative; color: rgb(255 255 255 / .2); }
.stars span { position: absolute; left: 0; top: 0; overflow: hidden; white-space: nowrap; color: #f5c518; }
.price { font: 700 34px/1.2 Inter; color: #f3f1e6; background: rgb(0 0 0 / .22); padding: 14px 22px; border-radius: 16px; display: inline-block; max-width: 100%; }
.list { list-style: none; padding: 0; margin-top: 56px; display: flex; flex-direction: column; gap: 26px; }
.list li { display: flex; gap: 26px; align-items: flex-start; font: 500 38px/1.3 Inter; background: rgb(255 255 255 / .07);
  border: 2px solid rgb(255 255 255 / .1); border-radius: 28px; padding: 28px 32px; }
.list .ic { flex: none; width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; font: 800 32px/1 Inter; }
.good .ic { background: #ddd65c; color: #1a3626; } .bad .ic { background: #e35fb8; color: #fff; }
.facts { margin-top: 56px; display: flex; flex-direction: column; border-radius: 30px; overflow: hidden; border: 2px solid rgb(255 255 255 / .12); }
.facts div { display: flex; justify-content: space-between; gap: 30px; padding: 30px 36px; font: 500 34px/1.3 Inter; background: rgb(255 255 255 / .05); }
.facts div:nth-child(odd) { background: rgb(255 255 255 / .09); }
.facts dt { color: rgb(243 241 230 / .7); flex: none; max-width: 42%; } .facts dd { text-align: right; font-weight: 700; color: #fff; }
.quote { margin-top: 56px; font: 600 46px/1.35 Inter; border-left: 10px solid #ddd65c; padding: 8px 0 8px 40px; }
.cta { margin-top: auto; margin-bottom: 40px; background: #ddd65c; color: #1a3626; border-radius: 32px; padding: 40px 44px; }
.cta p { font: 600 32px/1.3 Inter; opacity: .8; } .cta strong { display: block; font: 400 62px/1.1 "Lilita One"; margin-top: 10px; letter-spacing: .5px; }
.disc { font: 400 22px/1.4 Inter; color: rgb(243 241 230 / .6); margin-bottom: 120px; }
.foot { position: absolute; left: 88px; right: 88px; bottom: 56px; display: flex; justify-content: space-between; align-items: center;
  font: 600 26px/1 Inter; color: rgb(243 241 230 / .7); }
.dots { display: flex; gap: 12px; } .dots i { width: 14px; height: 14px; border-radius: 50%; background: rgb(255 255 255 / .25); }
.dots i.on { background: #ddd65c; width: 40px; border-radius: 8px; }
.swipe { color: #ddd65c; }
.tight .list { margin-top: 40px; gap: 18px; } .tight .list li { font-size: 33px; padding: 22px 28px; }
.tight .facts div { padding: 24px 32px; font-size: 31px; } .tight .quote { font-size: 40px; }
/* format persegi 1080×1080 */
.sq .slide { padding: 64px 72px 0; }
.sq .eyebrow { margin-top: 40px; font-size: 24px; }
.sq h1 { font-size: 92px; margin-top: 14px; }
.sq h2 { font-size: 70px; margin-top: 14px; }
.sq .hero { height: 400px; margin-top: 28px; }
.sq .hero-card { height: 430px; margin-top: 34px; }
.sq .price { font-size: 30px; padding: 12px 20px; }
.sq .sub-cover { display: none; }
.sq .list { margin-top: 30px; gap: 14px; }
.sq .list li { font-size: 30px; padding: 18px 24px; gap: 20px; border-radius: 22px; }
.sq .list .ic { width: 46px; height: 46px; font-size: 26px; }
.sq .facts { margin-top: 30px; border-radius: 24px; }
.sq .facts div { padding: 18px 28px; font-size: 28px; }
.sq .quote { margin-top: 30px; font-size: 34px; padding-left: 32px; border-left-width: 8px; }
.sq .cta { padding: 26px 34px; margin-bottom: 20px; border-radius: 26px; }
.sq .cta p { font-size: 26px; } .sq .cta strong { font-size: 48px; }
.sq .disc { font-size: 19px; margin-bottom: 86px; }
.sq .foot { left: 72px; right: 72px; bottom: 38px; font-size: 23px; }
.sq.tight .list { margin-top: 24px; gap: 10px; } .sq.tight .list li { font-size: 27px; padding: 14px 22px; }
.sq.tight .facts div { padding: 14px 26px; font-size: 25px; } .sq.tight .quote { font-size: 30px; }
.sq.tight h1 { font-size: 80px; } .sq.tight .hero-card { height: 360px; margin-top: 22px; } .sq.tight .hero { height: 340px; }
.glow { position: absolute; width: 700px; height: 700px; border-radius: 50%; right: -260px; top: -260px; background: #ddd65c; opacity: .07; }
`;

const top = (label) => `<div class="glow"></div><div class="top"><div class="logo">michael<i>asia</i></div><div class="pill">${label}</div></div>`;
const foot = (n) => `<div class="foot"><span>@michaelasia</span><div class="dots">${Array.from({ length: TOTAL }, (_, i) => `<i class="${i + 1 === n ? "on" : ""}"></i>`).join("")}</div><span class="swipe">${n < TOTAL ? "Geser →" : "Simpan 🔖"}</span></div>`;
const page = (body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body class="${PORTRAIT ? "" : "sq"}"><div class="slide">${body}</div></body></html>`;
const shortItem = (t) => esc(t.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+—\s+.*/, "").trim());

const slides = [
  // 1. Sampul
  page(`${top(`${cat.icon} ${esc(cat.name)}`)}
    <div class="eyebrow">Review jujur</div>
    <h1>${esc(r.product)}</h1>
    ${heroHtml || `<p class="sub">${esc(r.summary)}</p>`}
    <div style="margin-top:44px"><span class="price">${esc(r.price)}</span></div>
    ${img ? `<p class="sub sub-cover" style="font-size:36px">${esc(r.summary.split(/(?<=\.)\s/)[0])}</p>` : ""}
    ${foot(1)}`),
  // 2. Fakta utama
  page(`${top("Fakta utama")}
    <h2>${finance ? "Biaya &amp; fasilitas" : "Spesifikasi"}</h2>
    <dl class="facts">${specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${foot(2)}`),
  // 3. Kelebihan
  page(`${top("👍 Kelebihan")}
    <h2>Yang kami suka</h2>
    <ul class="list good">${r.pros.slice(0, 5).map((p) => `<li><span class="ic">✓</span><span>${shortItem(p)}</span></li>`).join("")}</ul>
    ${foot(3)}`),
  // 4. Kekurangan
  page(`${top("👎 Kekurangan")}
    <h2>Yang perlu diperhatikan</h2>
    <ul class="list bad">${r.cons.slice(0, 5).map((p) => `<li><span class="ic">!</span><span>${shortItem(p)}</span></li>`).join("")}</ul>
    ${foot(4)}`),
  // 5. Kesimpulan + CTA
  page(`${top("Kesimpulan")}
    <h2>Worth it?</h2>
    <p class="quote">${esc(r.verdict)}</p>
    <div class="cta"><p>Baca review lengkap &amp; bandingkan:</p><strong>${esc(shortUrl)}</strong></div>
    ${finance ? `<p class="disc">Bukan rekomendasi keuangan. Biaya &amp; fasilitas dapat berubah — cek situs resmi penerbit.${r.checked ? ` Data per ${esc(r.checked)}.` : ""}</p>` : `<div style="height:120px"></div>`}
    ${foot(5)}`),
];

// caption
const tags = {
  "kartu-kredit": "#kartukredit #creditcard #tipskeuangan #keuangan #finansial",
  "reksa-dana": "#reksadana #investasi #investasipemula #keuangan #finansial",
  ponsel: "#reviewhp #smartphone #gadget #hpbaru #teknologi",
  router: "#router #wifi #internet #gadget #teknologi",
  laptop: "#laptop #reviewlaptop #gadget #teknologi #kerja",
  makanan: "#reviewmakanan #kuliner #jajanan #makananenak #rekomendasimakanan",
}[r.category] || "#review";
const brandTag = "#" + r.product.replace(/\(.*?\)/g, "").replace(/[^A-Za-z0-9]/g, "");
const caption = `${r.title.replace(/^Review\s+/, "")} ${cat.icon || "✨"}✨

${r.summary}

👍 Kelebihan
${r.pros.slice(0, 4).map((p) => `• ${p}`).join("\n")}

👎 Kekurangan
${r.cons.slice(0, 3).map((p) => `• ${p}`).join("\n")}

Review lengkap + tabel perbandingan: ${shortUrl} (link di bio)
${finance ? `\nInfo ini bersifat edukasi, bukan rekomendasi. Biaya & fasilitas dapat berubah — selalu cek situs resmi penerbit.${r.checked ? ` Data per ${r.checked}.` : ""}\n` : ""}
${cat.promoCode ? `🎁 ${cat.promoLabel || "Kode referral"}: ${cat.promoCode}\n\n` : ""}${affiliate ? "Mengandung link afiliasi — komisi tidak menambah harga untuk Anda.\n\n" : ""}Simpan 🔖 & bagikan ke teman yang butuh!

#michaelasia ${brandTag} ${tags} #review #reviewjujur
`;


// ---------- Story 1080×1920 ----------
// Area aman: ±250 px atas & bawah dibiarkan untuk tampilan Instagram (nama akun, kolom balas).
const storyCss = css.replace(`html, body { width: 1080px; height: ${H}px; }`, "html, body { width: 1080px; height: 1920px; }") + `
.story { position: relative; width: 1080px; height: 1920px; padding: 250px 88px 0; display: flex; flex-direction: column; }
.story h1 { font-size: 120px; margin-top: 18px; }
.story .eyebrow { margin-top: 48px; }
.story .hero { height: 440px; margin-top: 40px; }
.story .hero-card { height: 470px; margin-top: 30px; }
.story .hl { list-style: none; padding: 0; margin-top: 44px; display: flex; flex-direction: column; gap: 18px; }
.story .hl li { font: 600 35px/1.25 Inter; display: flex; gap: 22px; align-items: center; }
.story .hl li::before { content: "✓"; flex: none; width: 56px; height: 56px; border-radius: 50%; background: #ddd65c; color: #1a3626; display: grid; place-items: center; font: 800 30px/1 Inter; }
.story .tap { margin-top: auto; margin-bottom: 250px; text-align: center; padding-top: 30px; }
.story .tap p { font: 600 34px/1.3 Inter; color: rgb(243 241 230 / .85); }
.story .tap strong { display: block; font: 400 64px/1.1 "Lilita One"; color: #ddd65c; margin-top: 10px; }
.story .tap .arrow { font-size: 64px; color: #e35fb8; margin-top: 8px; line-height: 1; }
.tight .story h1 { font-size: 96px; } .tight .story .hero { height: 360px; margin-top: 30px; } .tight .story .hero-card { height: 400px; margin-top: 20px; }
.tight .story .hl { margin-top: 32px; gap: 14px; } .tight .story .hl li { font-size: 31px; }
.tight .story .sub { font-size: 34px; }
`;
const highlights = r.pros.slice(0, 3).map((x) => shortItem(x).replace(/\s+—.*$/, ""));
const storyPage = (tap, extraCss = "") => `<!doctype html><html><head><meta charset="utf-8"><style>${storyCss}${extraCss}</style></head><body><div class="story">
  <div class="glow"></div>
  <div class="top"><div class="logo">michael<i>asia</i></div><div class="pill">Review baru</div></div>
  <div class="eyebrow">${cat.icon} ${esc(cat.name)}</div>
  <h1>${esc(r.product)}</h1>
  ${heroHtml || `<p class="sub">${esc(r.summary)}</p>`}
  <ul class="hl">${highlights.map((h) => `<li>${h}</li>`).join("")}</ul>
  ${tap}
</div></body></html>`;
// Instagram Story: ajak ke postingan (pasang stiker link/postingan di ruang bawah)
const storyHtml = storyPage(`<div class="tap"><p>Kelebihan, kekurangan &amp; kesimpulan lengkap</p><strong>Lihat postingan terbaru</strong><div class="arrow">↓</div></div>`);
// Status WhatsApp: link dicetak di gambar; bawah dikosongkan untuk teks keterangan status
const waHtml = storyPage(`<div class="tap wa"><p>Baca review lengkap &amp; bandingkan</p><strong>${esc(shortUrl)}</strong></div>`,
  `.story .tap.wa { margin-bottom: 330px; background: #ddd65c; color: #1a3626; border-radius: 32px; padding: 34px 30px; }
   .story .tap.wa p { color: #1a3626; opacity: .8; } .story .tap.wa strong { color: #1a3626; font-size: 62px; }`);
const waCaption = `Review baru: ${r.product} ${cat.icon}

${highlights.map((h) => `✅ ${h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")}`).join("\n")}

Kelebihan, kekurangan & kesimpulan lengkap 👉 https://${shortUrl}
`;

// render
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const OUT = join(ROOT, "instagram", r.slug);
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1080, height: H } });
for (const [i, html] of slides.entries()) {
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  const check = () => p.evaluate(() => {
    const s = document.querySelector(".slide"), f = document.querySelector(".foot").getBoundingClientRect().top;
    return [...s.children].filter((c) => !c.classList.contains("foot") && !c.classList.contains("glow")).some((c) => c.getBoundingClientRect().bottom > f - 10);
  });
  let overflow = await check();
  if (overflow) { await p.evaluate(() => document.body.classList.add("tight")); overflow = await check(); }
  if (overflow) console.warn(`⚠ Slide ${i + 1}: teks terlalu panjang, sebagian bisa tertutup — persingkat datanya.`);
  await p.screenshot({ path: join(OUT, `slide-${i + 1}.jpg`), type: "jpeg", quality: 85 });
}
await p.setViewportSize({ width: 1080, height: 1920 });
for (const [file, html] of [["story.jpg", storyHtml], ["whatsapp-status.jpg", waHtml]]) {
  await p.setContent(html, { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  const check = () => p.evaluate(() => {
    const tap = document.querySelector(".tap").getBoundingClientRect().top;
    return [...document.querySelectorAll(".story > *:not(.tap):not(.glow)")].some((c) => c.getBoundingClientRect().bottom > tap - 10);
  });
  let over = await check();
  if (over) { await p.evaluate(() => document.body.classList.add("tight")); over = await check(); }
  // Masih sesak? buang poin kelebihan terakhir satu per satu (minimal 1 tersisa)
  while (over && await p.evaluate(() => { const l = document.querySelectorAll(".hl li"); if (l.length > 1) { l[l.length - 1].remove(); return true; } return false; })) over = await check();
  if (over) console.warn(`⚠ ${file}: konten terlalu panjang — persingkat kelebihan atau judul.`);
  await p.screenshot({ path: join(OUT, file), type: "jpeg", quality: 85 });
}
await browser.close();
await writeFile(join(OUT, "caption.txt"), caption);
await writeFile(join(OUT, "whatsapp-status.txt"), waCaption);
const nThreads = await writeThreads(r);
console.log(`✔ ${slides.length} slide + story IG + status WhatsApp + caption + utas Threads (${nThreads}) → instagram/${r.slug}/`);
