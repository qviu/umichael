// Skrining saham syariah JII70 — data dari /saham.json (dibuat saat build dari saham.info)
// Pencarian saham bersama (skrining & kalender dividen):
// - tidak peka huruf besar/kecil, tanda baca, dan kata "PT", "Tbk", "Persero"
// - beberapa kata = semua kata harus cocok, urutan bebas ("mandiri bank")
// - beberapa kode sekaligus = salah satu cocok ("BBCA BBRI" atau "BBCA, BBRI")
// - cocok juga dengan nama populer/nama lama (alias), mis. "Adaro" → ADRO, "Telkom" → TLKM
window.shNorm = (s = "") => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
window.shMatcher = (query, codes) => {
  const stop = new Set(["pt", "tbk", "persero"]);
  const terms = window.shNorm(query).split(" ").filter((t) => t && !stop.has(t));
  if (!terms.length) return () => true;
  if (terms.length > 1 && terms.every((t) => codes.has(t))) { const want = new Set(terms); return (hay, code) => want.has(code.toLowerCase()); }
  return (hay) => terms.every((t) => hay.includes(t));
};
(() => {
  const form = document.getElementById("sh-form");
  if (!form) return;
  const grid = document.getElementById("sh-grid"), count = document.getElementById("sh-count");
  const defSort = form.elements.sort?.options[0]?.value || "yld";
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
  const cap = (n) => n >= 1e12 ? `Rp${(n / 1e12).toLocaleString("id-ID", { maximumFractionDigits: n >= 1e14 ? 0 : 1 })} T` : `Rp${(n / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 0 })} M`;
  const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const tgl = (d) => { const [y, m, dd] = String(d).split("-"); return y && m ? `${Number(dd)} ${BLN[Number(m) - 1]} ${y}` : d; };
  let items = [], yldLabel = "Dividend yield", codes = new Set(), shown = 60, list = [], non = {}, nonLabel = "";

  const card = (x) => `<article class="sh-card${/^HSC/.test(x.cat) ? " sh-card-hsc" : ""}">
    <div class="sh-top">
      <img src="${esc(x.logo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <div><p class="sh-code">${esc(x.code)}</p><p class="sh-name">${esc(x.name)}</p></div>
    </div>
    <p class="sh-tags"><span class="sh-tag">${esc(x.sector)}</span><span class="sh-tag sh-cat${/^(tidak|non)/i.test(x.cat) ? " sh-cat-no" : ""}">${esc(x.cat)}</span></p>
    <dl class="sh-stats">
      <div><dt>Harga</dt><dd>${x.price ? `${rp(x.price)}<small>/lembar</small>` : "—"}</dd></div>
      <div><dt>${x.mcap !== undefined ? "Kapitalisasi" : "Per lot (100 lbr)"}</dt><dd>${x.mcap !== undefined ? (x.mcap ? cap(x.mcap) : "—") : rp(x.lot)}</dd></div>
      <div><dt>${esc(yldLabel)}</dt><dd class="${x.yld >= 5 ? "sh-hi" : ""}">${x.yld ? x.yld.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%" : "—"}</dd></div>
    </dl>
    ${x.board ? `<p class="sh-div">Papan ${esc(x.board)}${x.price ? ` · per lot ${rp(x.lot)}` : ""}</p>` : ""}
    ${x.ipo || x.listed ? `<p class="sh-div">${[x.ipoListed || x.listed ? `Listing ${esc(tgl(x.ipoListed || x.listed))}` : "", x.ipo ? `Harga IPO ${x.ipo < 100 ? "Rp" + x.ipo.toLocaleString("id-ID", { maximumFractionDigits: 2 }) : rp(x.ipo)}${x.ipo0 && x.ipo0 !== x.ipo ? ` <small>(awal ${rp(x.ipo0)}, disesuaikan split)</small>` : ""}` : "", x.ipo && x.ipoChg !== null && x.ipoChg !== undefined ? `<span class="${x.ipoChg >= 0.05 ? "ip-up" : x.ipoChg <= -0.05 ? "ip-down" : ""}">${x.ipoChg > 0 ? "+" : ""}${x.ipoChg.toLocaleString("id-ID", { maximumFractionDigits: Math.abs(x.ipoChg) < 10 ? 1 : 0 })}% sejak IPO</span>` : ""].filter(Boolean).join(" · ")}${x.ipoSplitUnk ? ` <small>(belum disesuaikan split lama)</small>` : ""}${x.ipoAs ? ` (IPO sebagai ${esc(x.ipoAs)})` : ""}${x.ipoUw ? `<br>Penjamin emisi: ${x.ipoUw.map(esc).join(", ")}` : ""}</p>` : ""}
    ${x.div ? `<p class="sh-div">Dividen terakhir: ${esc(x.div)}</p>` : ""}
  </article>`;

  // Daftar panjang (mis. semua saham syariah) ditampilkan bertahap, 60 kartu per klik.
  const paint = () => {
    grid.innerHTML = list.length ? list.slice(0, shown).map(card).join("") + (list.length > shown ? `<p class="sh-more"><button type="button" class="btn btn-sm btn-ghost">Tampilkan ${Math.min(60, list.length - shown)} lagi (${list.length - shown} tersisa)</button></p>` : "") : `<p class="sh-empty">${nonHit() || "Tidak ada emiten yang cocok dengan filter ini."}</p>`;
  };
  // Halaman yang menyertakan daftar kode di luar cakupan (d.non) memberi tahu kenapa kodenya tidak muncul.
  const nonHit = () => {
    const q = String(form.elements.q?.value || "").toUpperCase().split(/[^A-Z0-9]+/).filter((c) => non[c] !== undefined);
    return q.length ? q.map((c) => `<strong>${esc(c)}</strong>${non[c] ? ` (${esc(non[c])})` : ""}`).join(", ") + ` ${esc(nonLabel)}.` : "";
  };
  grid.addEventListener("click", (e) => { if (e.target.closest(".sh-more button")) { shown += 60; paint(); } });
  const render = () => {
    const f = Object.fromEntries(new FormData(form));
    const m = window.shMatcher(f.q || "", codes);
    shown = 60;
    list = items.filter((x) => m(x.hay, x.code) &&
      (!f.sector || x.sector === f.sector) && (!f.cat || x.cat === f.cat) && (!f.board || x.board === f.board) && (!f.lot || (x.lot && x.lot <= Number(f.lot))));
    list.sort(f.sort === "lot" ? (a, b) => (a.lot || Infinity) - (b.lot || Infinity) : f.sort === "code" ? (a, b) => a.code.localeCompare(b.code)
      : f.sort === "mcap" ? (a, b) => (b.mcap || 0) - (a.mcap || 0) : f.sort === "new" ? (a, b) => (b.ipoListed || b.listed || "").localeCompare(a.ipoListed || a.listed || "") : f.sort === "old" ? (a, b) => (a.ipoListed || a.listed || "9999").localeCompare(b.ipoListed || b.listed || "9999") || a.code.localeCompare(b.code) : (a, b) => b.yld - a.yld);
    count.textContent = `${list.length} emiten`;
    paint();
    try { const u = new URL(location.href); for (const [k, v] of Object.entries(f)) { if (v && !(k === "sort" && v === defSort)) u.searchParams.set(k, v); else u.searchParams.delete(k); } history.replaceState(null, "", u); } catch {}
  };

  form.addEventListener("input", render);
  form.addEventListener("reset", () => setTimeout(render, 0));
  form.addEventListener("submit", (e) => e.preventDefault());
  // Filter bisa dibagikan lewat URL: /saham/?sector=Energi&lot=500000
  const params = new URLSearchParams(location.search);
  for (const [k, v] of params) if (form.elements[k]) form.elements[k].value = v;
  fetch(`${form.dataset.src || "/saham.json"}?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then((d) => { items = d.items || []; for (const x of items) x.hay = window.shNorm(`${x.code} ${x.name} ${x.alias || ""} ${x.sector}`); codes = new Set(items.map((x) => x.code.toLowerCase())); if (d.yldLabel) yldLabel = d.yldLabel; non = d.non || {}; nonLabel = d.nonLabel || ""; render(); })
    .catch(() => { grid.innerHTML = `<p class="sh-empty">Gagal memuat data saham. Coba muat ulang halaman.</p>`; });
})();
