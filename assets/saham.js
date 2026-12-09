// Skrining saham syariah JII70 — data dari /saham.json (dibuat saat build dari saham.info)
(() => {
  const form = document.getElementById("sh-form");
  if (!form) return;
  const grid = document.getElementById("sh-grid"), count = document.getElementById("sh-count");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
  let items = [], yldLabel = "Dividend yield";

  const card = (x) => `<article class="sh-card">
    <div class="sh-top">
      <img src="${esc(x.logo)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
      <div><p class="sh-code">${esc(x.code)}</p><p class="sh-name">${esc(x.name)}</p></div>
    </div>
    <p class="sh-tags"><span class="sh-tag">${esc(x.sector)}</span><span class="sh-tag sh-cat${/^tidak/i.test(x.cat) ? " sh-cat-no" : ""}">${esc(x.cat)}</span></p>
    <dl class="sh-stats">
      <div><dt>Harga</dt><dd>${rp(x.price)}<small>/lembar</small></dd></div>
      <div><dt>Per lot (100 lbr)</dt><dd>${rp(x.lot)}</dd></div>
      <div><dt>${esc(yldLabel)}</dt><dd class="${x.yld >= 5 ? "sh-hi" : ""}">${x.yld ? x.yld.toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%" : "—"}</dd></div>
    </dl>
    ${x.div ? `<p class="sh-div">Dividen terakhir: ${esc(x.div)}</p>` : ""}
  </article>`;

  const render = () => {
    const f = Object.fromEntries(new FormData(form));
    const q = (f.q || "").trim().toLowerCase();
    let list = items.filter((x) =>
      (!q || x.code.toLowerCase().includes(q) || x.name.toLowerCase().includes(q)) &&
      (!f.sector || x.sector === f.sector) && (!f.cat || x.cat === f.cat) && (!f.lot || x.lot <= Number(f.lot)));
    list.sort(f.sort === "lot" ? (a, b) => a.lot - b.lot : f.sort === "code" ? (a, b) => a.code.localeCompare(b.code) : (a, b) => b.yld - a.yld);
    count.textContent = `${list.length} emiten`;
    grid.innerHTML = list.length ? list.map(card).join("") : `<p class="sh-empty">Tidak ada emiten yang cocok dengan filter ini.</p>`;
    try { const u = new URL(location.href); for (const [k, v] of Object.entries(f)) { if (v && !(k === "sort" && v === "yld")) u.searchParams.set(k, v); else u.searchParams.delete(k); } history.replaceState(null, "", u); } catch {}
  };

  form.addEventListener("input", render);
  form.addEventListener("reset", () => setTimeout(render, 0));
  form.addEventListener("submit", (e) => e.preventDefault());
  // Filter bisa dibagikan lewat URL: /saham/?sector=Energi&lot=500000
  const params = new URLSearchParams(location.search);
  for (const [k, v] of params) if (form.elements[k]) form.elements[k].value = v;
  fetch(`${form.dataset.src || "/saham.json"}?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then((d) => { items = d.items || []; if (d.yldLabel) yldLabel = d.yldLabel; render(); })
    .catch(() => { grid.innerHTML = `<p class="sh-empty">Gagal memuat data saham. Coba muat ulang halaman.</p>`; });
})();
