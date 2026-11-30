// Generator konten Threads (utas 4–5 postingan) dari data review.
// Pakai:  node threads.mjs <slug-review>   → instagram/<slug>/threads.txt
// Juga dijalankan otomatis oleh instagram.mjs.
//
// Jika review punya kolom "threads" (diisi lewat admin), teks itu yang dipakai: pisahkan tiap
// postingan dengan baris berisi --- saja. Tanpa itu, utas dibuat otomatis dari ringkasan,
// spesifikasi, kelebihan, kekurangan, dan kesimpulan. Batas Threads: 500 karakter per postingan.
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { site, categories, reviews } from "./content/data.mjs";
import { links, shortDomain } from "./content/links.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
export const LIMIT = 500;

// Threads hanya menautkan satu topik per postingan → satu tag per kategori
const TOPIC = {
  "kartu-kredit": "#KartuKredit", "reksa-dana": "#ReksaDana", ponsel: "#ReviewHP",
  router: "#InternetRumah", laptop: "#ReviewLaptop", makanan: "#Kuliner",
};

const host = (u) => new URL(u).host;
const shortFor = (target) => {
  const code = Object.keys(links).find((k) => links[k].split(/[?#]/)[0] === target);
  return code ? `${host(shortDomain)}/${code}` : "";
};
const clean = (t) => String(t).replace(/\s*\((?:contoh|misalnya)[^)]*\)/gi, "").trim();
const firstSentences = (t, max) => {
  const parts = String(t).match(/[^.!?]+[.!?]+/g) || [String(t)];
  let out = "";
  for (const s of parts) { if ((out + s).trim().length > max) break; out += s; }
  return (out || parts[0]).trim();
};
// Tambah butir daftar selama postingan masih muat
const fit = (head, items, tail = "", bullet = "• ") => {
  let body = head;
  for (const it of items) {
    const next = `${body}\n${bullet}${it}`;
    if ((next + tail).length > LIMIT) break;
    body = next;
  }
  return body + tail;
};

export function threadsPosts(r) {
  const cat = categories.find((c) => c.slug === r.category) || {};
  const finance = cat.group === "Keuangan";
  const affiliate = !!cat.affiliate || !!r.buyUrl;
  const reviewUrl = shortFor(`/review/${r.slug}/`) || `${host(site.url)}/review/${r.slug}`;
  const buyUrl = !r.buyUrl ? "" : r.buyUrl.startsWith(shortDomain) ? r.buyUrl.replace(/^https?:\/\//, "") : shortFor(r.buyUrl) || r.buyUrl;
  const tag = TOPIC[r.category] || "#Review";

  if (r.threads && String(r.threads).trim()) {
    return String(r.threads).replace(/\r\n/g, "\n").split(/\n\s*---\s*\n/).map((s) => s.trim()).filter(Boolean);
  }

  const name = r.title.replace(/^Review\s+/, "");
  const specs = Object.entries(r.specs).filter(([k, v]) => v && !/^[—–-]$/.test(String(v).trim()) && !/^welcome bonus$/i.test(k) && v !== "Tidak ada saat ini").slice(0, 7);
  const posts = [
    `${name} ${cat.icon || "✨"}\n\n${r.summary}\n\nRangkumannya di utas ini 🧵👇`,
    fit(finance ? "📋 Fakta utama:" : "📋 Spesifikasi utama:", specs.map(([k, v]) => `${k}: ${clean(v)}`)),
    fit("👍 Kelebihan:", r.pros.slice(0, 5).map(clean)),
    fit("👎 Kekurangan:", r.cons.slice(0, 5).map(clean), "\n\nAda yang sudah pakai? Ceritakan pengalamanmu di balasan 👇"),
  ];
  const extras = [
    `\n\nReview lengkap + tabel perbandingan:\n👉 ${reviewUrl}`,
    buyUrl ? `\n\n🛒 Beli: ${buyUrl}` : "",
    cat.promoCode ? `\n\n🎁 ${cat.promoLabel || "Kode referral"}: ${cat.promoCode}` : "",
    finance ? `\n\nInfo edukasi, bukan rekomendasi. Ketentuan bisa berubah — cek situs resmi penerbit.` : "",
    affiliate ? `\n\nMengandung link afiliasi.` : "",
    `\n\n${tag}`,
  ].join("");
  posts.push(`💡 Kesimpulan: ${firstSentences(r.verdict, LIMIT - extras.length - 16)}${extras}`);
  return posts;
}

// Satu postingan untuk catatan pemakaian terbaru (dipakai saat review lama mendapat update)
export function updatePost(r) {
  const u = r.updates?.[0];
  if (!u) return "";
  const reviewUrl = shortFor(`/review/${r.slug}/`) || `${host(site.url)}/review/${r.slug}`;
  const tag = TOPIC[r.category] || "#Review";
  const date = new Date(u.date + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const head = `📝 Update pemakaian ${r.product} (${date})${u.title ? `\n${u.title}` : ""}\n\n`;
  const tail = `\n\nCatatan lengkap: ${reviewUrl}\n\n${tag}`;
  const text = u.body.filter((b) => !/^!\[/.test(b)).map((b) => b.replace(/^#{2,3} /, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/_(.+?)_/g, "$1").replace(/^\s*[-*] /gm, "• ")).join("\n\n");
  const room = LIMIT - head.length - tail.length;
  const body = text.length <= room ? text : text.slice(0, room - 1).replace(/\s+\S*$/, "") + "…";
  return head + body + tail;
}

export async function writeThreads(r) {
  const posts = threadsPosts(r);
  const n = posts.length;
  posts.forEach((p, i) => { if (p.length > LIMIT) console.warn(`⚠ Threads ${i + 1}/${n}: ${p.length} karakter (batas ${LIMIT}) — persingkat.`); });
  const text = posts.map((p, i) => `[${i + 1}/${n}] (${p.length} karakter)\n${p}`).join("\n\n");
  const out = join(ROOT, "instagram", r.slug);
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "threads.txt"), text + "\n");
  const up = updatePost(r);
  if (up) await writeFile(join(out, "threads-update.txt"), `(${up.length} karakter)\n${up}\n`);
  return n;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const slug = process.argv[2];
  const r = reviews.find((x) => x.slug === slug);
  if (!r) { console.error(`Pakai: node threads.mjs <slug>\nSlug tersedia:\n  ${reviews.map((x) => x.slug).join("\n  ")}`); process.exit(1); }
  const n = await writeThreads(r);
  console.log(`✔ Utas Threads ${n} postingan → instagram/${r.slug}/threads.txt`);
}
