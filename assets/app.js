// Menu mobile
const btn = document.querySelector(".menu-btn");
const nav = document.getElementById("nav");
btn?.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  btn.setAttribute("aria-expanded", open);
});

// Halaman pencarian
const results = document.getElementById("results");
if (results) {
  const input = document.getElementById("q");
  const status = document.getElementById("search-status");
  const q = new URLSearchParams(location.search).get("q") || "";
  input.value = q;
  const esc = (s = "") => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  fetch(`/search.json?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then((items) => {
    const run = (query) => {
      const terms = norm(query).split(/\s+/).filter(Boolean);
      if (!terms.length) { results.innerHTML = ""; status.textContent = "Ketik kata kunci untuk mencari."; return; }
      const hits = items
        .map((it) => {
          const title = norm(it.t), hay = norm(`${it.t} ${it.s} ${it.c} ${it.k}`);
          if (!terms.every((t) => hay.includes(t))) return null;
          return { it, score: terms.filter((t) => title.includes(t)).length };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score);
      status.textContent = hits.length ? `${hits.length} hasil untuk “${query}”` : `Tidak ada hasil untuk “${query}”.`;
      results.innerHTML = hits.map(({ it }) => `
<article class="card"><a class="card-link" href="${it.u}">
  <div class="card-top"><span class="chip">${it.i} ${esc(it.c)}</span></div>
  <h3>${esc(it.t)}</h3><p>${esc(it.s)}</p>
  ${it.p ? `<div class="card-meta"><span class="price">${esc(it.p)}</span></div>` : ""}
</a></article>`).join("");
    };
    run(q);
    input.addEventListener("input", () => {
      run(input.value);
      history.replaceState(null, "", input.value ? `?q=${encodeURIComponent(input.value)}` : location.pathname);
    });
  }).catch(() => { status.textContent = "Pencarian tidak dapat dimuat."; });
}

// ================= Bandingkan =================
const CMP_KEY = "michael-cmp", CMP_MAX = 4;
const escH = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cmpLoad = () => { try { return JSON.parse(localStorage.getItem(CMP_KEY)) || []; } catch { return []; } };
const cmpSave = (l) => { try { localStorage.setItem(CMP_KEY, JSON.stringify(l)); } catch {} };
let cmpSel = cmpLoad(); // [{s: slug, c: kategori, n: nama}]

function cmpToast(msg) {
  let t = document.querySelector(".cmp-toast");
  if (!t) { t = document.createElement("div"); t.className = "cmp-toast"; t.setAttribute("role", "status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2600);
}

function cmpToggle({ s, c, n }) {
  if (cmpSel.some((x) => x.s === s)) cmpSel = cmpSel.filter((x) => x.s !== s);
  else if (cmpSel.length && cmpSel[0].c !== c) {
    if (!confirm("Produk ini dari kategori lain. Mulai perbandingan baru?")) return;
    cmpSel = [{ s, c, n }];
  } else if (cmpSel.length >= CMP_MAX) return cmpToast(`Maksimal ${CMP_MAX} produk. Hapus salah satu dulu.`);
  else cmpSel.push({ s, c, n });
  cmpSave(cmpSel); cmpRender();
}

function cmpRender() {
  document.querySelectorAll(".cmp-btn").forEach((b) => {
    const on = cmpSel.some((x) => x.s === b.dataset.slug);
    b.setAttribute("aria-pressed", on);
    b.textContent = on ? "✓ Dibandingkan" : "+ Bandingkan";
  });
  const tray = document.getElementById("cmp-tray");
  if (!tray || document.getElementById("cmp-app")) return;
  tray.hidden = !cmpSel.length;
  document.body.classList.toggle("has-tray", cmpSel.length > 0);
  tray.innerHTML = `<div class="wrap cmp-tray-row">
    <div class="cmp-tray-items">${cmpSel.map((x) => `<span class="cmp-chip">${escH(x.n)}<button type="button" data-rm="${x.s}" aria-label="Hapus ${escH(x.n)}">×</button></span>`).join("")}
      ${cmpSel.length < 2 ? `<span class="cmp-hint">Pilih ${2 - cmpSel.length} produk lagi</span>` : ""}</div>
    <div class="cmp-tray-actions">
      <button type="button" class="cmp-clear">Hapus</button>
      <a class="btn btn-sm${cmpSel.length < 2 ? " is-disabled" : ""}" href="/bandingkan/?p=${cmpSel.map((x) => x.s).join(",")}"${cmpSel.length < 2 ? ' aria-disabled="true" tabindex="-1"' : ""}>Bandingkan (${cmpSel.length})</a>
    </div></div>`;
}

document.addEventListener("click", (e) => {
  const b = e.target.closest(".cmp-btn");
  if (b) return cmpToggle({ s: b.dataset.slug, c: b.dataset.cat, n: b.dataset.name });
  const rm = e.target.closest("[data-rm]");
  if (rm && rm.closest("#cmp-tray")) { cmpSel = cmpSel.filter((x) => x.s !== rm.dataset.rm); cmpSave(cmpSel); return cmpRender(); }
  if (e.target.closest(".cmp-clear")) { cmpSel = []; cmpSave(cmpSel); cmpRender(); }
});
cmpRender();

// Buang produk yang sudah dihapus dari pilihan "Bandingkan" yang tersimpan di browser
if (cmpSel.length && !document.getElementById("cmp-app")) {
  fetch(`/compare.json?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then(({ products }) => {
    const ok = new Set(products.map((p) => p.slug));
    const kept = cmpSel.filter((x) => ok.has(x.s));
    if (kept.length !== cmpSel.length) { cmpSel = kept; cmpSave(cmpSel); cmpRender(); }
  }).catch(() => {});
}

// ---------- halaman /bandingkan/ ----------
const app = document.getElementById("cmp-app");
if (app) {
  fetch(`/compare.json?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then(({ categories, products }) => {
    const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));
    const catOf = Object.fromEntries(categories.map((c) => [c.slug, c]));
    const fromUrl = (new URLSearchParams(location.search).get("p") || "").split(",").filter((s) => bySlug[s]);
    let list = (fromUrl.length ? fromUrl : cmpSel.map((x) => x.s).filter((s) => bySlug[s])).slice(0, CMP_MAX);
    let onlyDiff = false;

    const sync = () => {
      cmpSel = list.map((s) => ({ s, c: bySlug[s].cat, n: bySlug[s].name })); cmpSave(cmpSel);
      history.replaceState(null, "", list.length ? `?p=${list.join(",")}` : location.pathname);
    };

    const picker = (cat) => {
      const opts = products.filter((p) => (!cat || p.cat === cat) && !list.includes(p.slug));
      if (!opts.length || list.length >= CMP_MAX) return "";
      const groups = cat ? [catOf[cat]] : categories;
      return `<label class="cmp-add"><span>+ Tambah produk</span><select id="cmp-select"><option value="">Pilih…</option>${groups.map((c) => {
        const o = opts.filter((p) => p.cat === c.slug);
        return o.length ? `<optgroup label="${escH(c.name)}">${o.map((p) => `<option value="${p.slug}">${escH(p.name)}</option>`).join("")}</optgroup>` : "";
      }).join("")}</select></label>`;
    };

    const render = () => {
      const items = list.map((s) => bySlug[s]);
      const cat = items[0]?.cat;
      if (items.length < 2) {
        app.innerHTML = `<div class="cmp-empty">
          <p>${items.length ? `Anda memilih <strong>${escH(items[0].name)}</strong>. Tambahkan minimal satu produk lagi.` : "Belum ada produk yang dipilih. Pilih dari daftar di bawah, atau klik <strong>+ Bandingkan</strong> di kartu produk mana pun."}</p>
          ${picker(cat)}
          <div class="cmp-cats">${categories.filter((c) => products.filter((p) => p.cat === c.slug).length >= 2).map((c) => {
            const s = products.filter((p) => p.cat === c.slug).slice(0, CMP_MAX).map((p) => p.slug).join(",");
            return `<a class="tile" href="?p=${s}"><span class="tile-icon">${c.icon}</span><span class="tile-name">Bandingkan ${escH(c.name)}</span></a>`;
          }).join("")}</div></div>`;
        return bind();
      }
      const mixed = items.some((p) => p.cat !== cat);
      const keys = [...new Set(items.flatMap((p) => Object.keys(p.specs)))];
      const same = (vals) => vals.every((v) => v === vals[0]);
      const row = (label, vals, html = (v) => escH(v ?? "—"), always = false) => {
        if (onlyDiff && !always && same(vals.map((v) => JSON.stringify(v ?? "—")))) return "";
        return `<tr><th scope="row">${label}</th>${vals.map((v) => `<td>${html(v)}</td>`).join("")}</tr>`;
      };
      const ul = (a) => `<ul>${a.map((x) => `<li>${escH(x)}</li>`).join("")}</ul>`;
      app.innerHTML = `
        ${mixed ? `<p class="note">Produk yang dipilih berasal dari kategori berbeda, jadi sebagian baris mungkin tidak sebanding.</p>` : ""}
        <div class="cmp-toolbar">
          ${picker(mixed ? null : cat)}
          <label class="cmp-toggle"><input type="checkbox" id="cmp-diff"${onlyDiff ? " checked" : ""}> Tampilkan perbedaan saja</label>
          <button type="button" class="btn btn-sm btn-ghost" id="cmp-share">🔗 Salin link</button>
        </div>
        <div class="table-scroll cmp-scroll"><table class="cmp-table" style="--cols:${items.length}">
          <thead><tr><th scope="col" class="cmp-corner">${catOf[cat] ? `${catOf[cat].icon} ${escH(catOf[cat].name)}` : ""}</th>${items.map((p) => `
            <th scope="col"><div class="cmp-head">
              <button type="button" class="cmp-x" data-x="${p.slug}" aria-label="Keluarkan ${escH(p.name)}">×</button>
              ${p.sample ? `<span class="badge badge-sample">Contoh</span>` : ""}
              ${p.img ? `<img class="cmp-img" src="${p.img}" alt="" loading="lazy">` : ""}
              <a class="cmp-name" href="/review/${p.slug}/">${escH(p.name)}</a>
              <div class="cmp-price">${escH(p.price)}</div>
            </div></th>`).join("")}</tr></thead>
          <tbody>
            ${row("Ringkasan", items.map((p) => p.summary), escH, true)}
            ${keys.map((k) => row(escH(k), items.map((p) => p.specs[k]))).join("")}
            ${row("👍 Kelebihan", items.map((p) => p.pros), ul, true)}
            ${row("👎 Kekurangan", items.map((p) => p.cons), ul, true)}
            ${row("Kesimpulan", items.map((p) => p.verdict), escH, true)}
            <tr><th scope="row"></th>${items.map((p) => `<td><a class="btn btn-sm" href="/review/${p.slug}/">Baca review →</a></td>`).join("")}</tr>
          </tbody>
        </table></div>
        ${items.some((p) => catOf[p.cat]?.finance) ? `<aside class="note"><strong>Penting:</strong> perbandingan ini bersifat edukasi, bukan rekomendasi. Biaya, bunga, dan fasilitas dapat berubah — cek dokumen resmi (RIPLAY/prospektus) dan pastikan produk diawasi OJK.</aside>` : ""}`;
      bind();
    };

    const bind = () => {
      app.querySelector("#cmp-select")?.addEventListener("change", (e) => {
        if (!e.target.value) return;
        list.push(e.target.value); sync(); render();
      });
      app.querySelectorAll("[data-x]").forEach((b) => b.addEventListener("click", () => { list = list.filter((s) => s !== b.dataset.x); sync(); render(); }));
      app.querySelector("#cmp-diff")?.addEventListener("change", (e) => { onlyDiff = e.target.checked; render(); });
      app.querySelector("#cmp-share")?.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(location.href); cmpToast("Link perbandingan disalin."); }
        catch { prompt("Salin link ini:", location.href); }
      });
    };

    sync(); render();
  }).catch(() => { app.innerHTML = `<p class="muted">Data perbandingan tidak dapat dimuat.</p>`; });
}

// ================= Halaman /review/: filter & urutkan =================
const rvGrid = document.getElementById("rv-grid");
if (rvGrid) {
  const cards = [...rvGrid.children];
  const sortSel = document.getElementById("rv-sort");
  const real = document.getElementById("rv-real");
  const count = document.getElementById("rv-count");
  const empty = document.getElementById("rv-empty");
  const chips = [...document.querySelectorAll(".rv-chip")];
  const qs = new URLSearchParams(location.search);
  let f = qs.get("kategori") || "";
  if (!chips.some((c) => c.dataset.f === f)) f = "";
  if (["date", "name"].includes(qs.get("urut"))) sortSel.value = qs.get("urut");
  if (real && qs.get("asli") === "1") real.checked = true;

  const apply = () => {
    chips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.f === f));
    const by = sortSel.value;
    const sorted = [...cards].sort((a, b) =>
      by === "name" ? a.dataset.name.localeCompare(b.dataset.name, "id")
      : b.dataset.date.localeCompare(a.dataset.date));
    let n = 0;
    for (const c of sorted) {
      const show = (!f || c.dataset.cat === f) && !(real?.checked && c.dataset.sample === "1");
      c.hidden = !show; if (show) n++;
      rvGrid.append(c);
    }
    count.textContent = `Menampilkan ${n} review`;
    empty.hidden = n > 0;
    const p = new URLSearchParams();
    if (f) p.set("kategori", f);
    if (by !== "date") p.set("urut", by);
    if (real?.checked) p.set("asli", "1");
    history.replaceState(null, "", p.toString() ? `?${p}` : location.pathname);
  };
  chips.forEach((c) => c.addEventListener("click", () => { f = c.dataset.f; apply(); }));
  sortSel.addEventListener("change", apply);
  real?.addEventListener("change", apply);
  apply();
}

// ================= Salin kode referral =================
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".promo-copy");
  if (!b) return;
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Tersalin ✓"; }
  catch { prompt("Salin kode ini:", b.dataset.copy); }
  setTimeout(() => (b.textContent = "Salin"), 2000);
});

// ================= Kalkulator estimasi poin =================
const calcForm = document.getElementById("calc-form");
if (calcForm) {
  const tbody = document.querySelector("#calc-table tbody");
  const totalEl = document.getElementById("calc-total");
  const nf = (n, d = 0) => n.toLocaleString("id-ID", { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const rp = (n) => "Rp" + nf(Math.round(n));
  const parse = (v) => Number(String(v).replace(/[^\d]/g, "")) || 0;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const keys = [...calcForm.querySelectorAll("input")].map((i) => i.name);
  const qs = new URLSearchParams(location.search);
  const focus = qs.get("kartu");
  // nilai awal dari URL (bisa dibagikan)
  for (const i of calcForm.querySelectorAll("input")) if (qs.has(i.name)) i.value = nf(parse(qs.get(i.name)));
  const txBox = document.getElementById("calc-tx");
  for (const i of txBox.querySelectorAll("input")) if (qs.has(i.name)) i.value = String(parse(qs.get(i.name)));
  const suppBox = txBox.querySelector('[name="supp"]');
  if (qs.get("tambahan") === "1") suppBox.checked = true;
  const capOf = (c) => c.monthlyCap ? c.monthlyCap + (suppBox.checked ? (c.supplementaryCap || 0) : 0) : 0;
  const tx = () => ({ online: parse(txBox.querySelector('[name="txOnline"]').value), offline: parse(txBox.querySelector('[name="txOffline"]').value) });
  // syarat minimal transaksi: "kurang X transaksi offline"
  const txShort = (c) => {
    const t = tx(), m = c.minTx || {}, out = [];
    if (m.offline && t.offline < m.offline) out.push(`${m.offline - t.offline} transaksi offline`);
    if (m.online && t.online < m.online) out.push(`${m.online - t.online} transaksi online`);
    return out;
  };

  const rateNow = (rates, date) => [...rates].filter((x) => !x.from || x.from <= date).sort((a, b) => (a.from || "").localeCompare(b.from || "")).pop() || rates[0];

  fetch(`/kalkulator.json?v=${window.MA_BUILD || ""}`).then((r) => r.json()).then((cards) => {
    // ---- kartu yang dimiliki & tujuan ----
    const ownBox = document.getElementById("calc-own");
    const planEl = document.getElementById("calc-plan");
    const owned = new Set((qs.get("punya") || "").split(",").filter((s) => cards.some((c) => c.slug === s)));
    if (qs.get("tujuan") === "miles") document.querySelector('input[name="calc-goal"][value="miles"]').checked = true;
    ownBox.innerHTML = cards.map((c) => `<label class="own-chip"><input type="checkbox" value="${c.slug}"${owned.has(c.slug) ? " checked" : ""}> ${escH(c.name)}</label>`).join("");
    const goal = () => document.querySelector('input[name="calc-goal"]:checked').value;
    // nilai per Rp1 juta belanja untuk sebuah kartu & kategori sesuai tujuan
    const worth = (c, rate, k) => {
      const v = rate[k];
      if (v === null || v === undefined || v === "") return null;
      if (goal() === "miles") return c.milesPerUnit ? Number(v) * c.milesPerUnit : 0;
      return c.valueRp === null || c.valueRp === undefined ? 0 : Number(v) * c.valueRp;
    };
    const fmtWorth = (n) => goal() === "miles" ? `${nf(n)} miles` : rp(n);

    const plan = (spend, label) => {
      const ownedAll = cards.filter((c) => owned.has(c.slug));
      const blocked = ownedAll.filter((c) => txShort(c).length);
      const mine = ownedAll.filter((c) => !txShort(c).length);
      if (!mine.length && ownedAll.length) { planEl.innerHTML = `<p class="muted">Syarat minimal transaksi kartu Anda belum terpenuhi dengan frekuensi transaksi saat ini.</p>`; return; }
      if (!mine.length) { planEl.innerHTML = ""; return; }
      const cats = keys.filter((k) => spend[k] > 0);
      if (!cats.length) { planEl.innerHTML = `<p class="muted">Isi perkiraan belanja di atas untuk melihat rekomendasi.</p>`; return; }
      // batas bulanan per kartu (dalam nilai sesuai tujuan)
      const capW = (c) => capOf(c) ? (goal() === "miles" ? capOf(c) * (c.milesPerUnit || 0) : capOf(c) * (c.valueRp || 0)) * 12 : Infinity;
      const used = new Map();
      let total = 0;
      // kategori dengan nilai terbesar dialokasikan dulu agar batas terpakai optimal
      const order = [...cats].sort((a, b) => spend[b] - spend[a]);
      const byK = {};
      for (const k of order) {
        const opts = mine.map((c) => {
          const w = worth(c, rateNow(c.rates, today), k);
          if (w === null) return null;
          const left = capW(c) - (used.get(c.slug) || 0);
          return { c, w, year: Math.min((spend[k] * 12 / 1e6) * w, Math.max(0, left)) };
        }).filter(Boolean);
        if (!opts.length) { byK[k] = { k, none: true }; continue; }
        opts.sort((a, b) => b.year - a.year || a.c.fee - b.c.fee);
        const best = opts[0];
        used.set(best.c.slug, (used.get(best.c.slug) || 0) + best.year);
        total += best.year;
        const capped = best.year < (spend[k] * 12 / 1e6) * best.w - 0.5;
        // sisa belanja setelah batas habis → kartu terbaik berikutnya
        let rest = null;
        if (capped && best.w > 0) {
          const usedSpend = best.year * 1e6 / (12 * best.w), left = spend[k] - usedSpend;
          const alt = opts.slice(1).map((o) => ({ ...o, year: Math.min((left * 12 / 1e6) * o.w, Math.max(0, capW(o.c) - (used.get(o.c.slug) || 0))) }))
            .filter((o) => o.year > 0).sort((a, b) => b.year - a.year)[0];
          if (alt) { used.set(alt.c.slug, (used.get(alt.c.slug) || 0) + alt.year); total += alt.year; rest = { c: alt.c, year: alt.year, spend: left }; }
        }
        byK[k] = { k, best, year: best.year, tie: opts.length > 1 && opts[1].year === best.year ? opts[1] : null, zero: best.year === 0, capped, rest };
      }
      const lines = cats.map((k) => byK[k]);
      // pembanding: satu kartu saja
      const single = mine.map((c) => {
        const r = rateNow(c.rates, today);
        return { c, t: Math.min(capW(c), cats.reduce((t, k) => { const w = worth(c, r, k); return t + (w === null ? 0 : (spend[k] * 12 / 1e6) * w); }, 0)) };
      }).sort((a, b) => b.t - a.t)[0];
      const gain = total - single.t;
      planEl.innerHTML = `<div class="plan-card">
        <h3>Rekomendasi pemakaian kartu</h3>
        <ul class="plan-list">${lines.map((l) => l.none
          ? `<li><span class="plan-cat">${escH(label[l.k])}</span><span class="plan-card-name muted">Tidak ada kartu Anda yang bisa dipakai</span></li>`
          : `<li><span class="plan-cat">${escH(label[l.k])}</span>
             <span class="plan-card-name"><a href="/review/${l.best.c.slug}/">${escH(l.best.c.name)}</a>${l.tie ? ` <small class="muted">(sama dengan ${escH(l.tie.c.name)})</small>` : ""}</span>
             <span class="plan-val">${l.zero ? `<span class="muted">${goal() === "miles" ? "tidak menghasilkan miles" : "tanpa reward"}</span>` : `${fmtWorth(l.year)}/tahun${l.capped ? " (kena batas)" : ""}`}</span>${l.rest ? `<span class="plan-rest">↳ sisa ±${rp(l.rest.spend)}/bulan pakai <a href="/review/${l.rest.c.slug}/">${escH(l.rest.c.name)}</a>: ${fmtWorth(l.rest.year)}/tahun</span>` : ""}</li>`).join("")}</ul>
        ${lines.filter((l) => !l.none && !l.zero && (l.best.c.minTx?.offline || l.best.c.minTx?.online)).map((l) => l.best.c).filter((c, i, a) => a.indexOf(c) === i).map((c) => `<p class="plan-req">📌 Agar cashback ${escH(c.name)} cair, lakukan minimal ${[c.minTx.offline ? `${c.minTx.offline} transaksi offline` : "", c.minTx.online ? `${c.minTx.online} transaksi online` : ""].filter(Boolean).join(" dan ")} per bulan dengan kartu ini.</p>`).join("")}
        ${blocked.map((c) => `<p class="plan-req is-blocked">⚠️ ${escH(c.name)} tidak dipakai: syarat belum terpenuhi (kurang ${txShort(c).join(" dan ")} per bulan).</p>`).join("")}
        <p class="plan-total">Total estimasi: <strong>${fmtWorth(total)}</strong> per tahun</p>
        ${mine.length > 1 && gain > 0.5 ? `<p class="plan-gain">👍 Lebih banyak <strong>${fmtWorth(gain)}</strong> per tahun dibanding hanya memakai ${escH(single.c.name)} untuk semua belanja.</p>` : ""}
        ${mine.length > 1 && gain <= 0.5 ? `<p class="muted">Dengan pola belanja ini, cukup pakai <strong>${escH(single.c.name)}</strong> untuk semua kategori.</p>` : ""}
        ${goal() === "miles" && total === 0 ? `<p class="muted">Kartu Anda tidak menghasilkan KrisFlyer miles. Ganti tujuan ke “Nilai Rupiah”.</p>` : ""}
        <p class="muted plan-fee">Iuran tahun ke-2 kartu yang dipilih: ${rp(ownedAll.reduce((t, c) => t + c.fee, 0))} per tahun (belum dikurangkan).</p>
      </div>`;
    };
    ownBox.addEventListener("change", (e) => { const v = e.target.value; e.target.checked ? owned.add(v) : owned.delete(v); run(); });
    document.querySelectorAll('input[name="calc-goal"]').forEach((i) => i.addEventListener("change", () => run()));

    const run = () => {
      const spend = Object.fromEntries(keys.map((k) => [k, parse(calcForm.elements[k].value)]));
      const monthly = keys.reduce((t, k) => t + spend[k], 0);
      totalEl.textContent = `Total belanja: ${rp(monthly)} per bulan · ${rp(monthly * 12)} per tahun`;
      const rows = cards.map((c) => {
        const cur = rateNow(c.rates, today);
        const next = c.rates.filter((x) => x.from && x.from > today).sort((a, b) => a.from.localeCompare(b.from))[0];
        const calc = (rate) => {
          let monthly = 0; const skipped = [];
          for (const k of keys) {
            if (!spend[k]) continue;
            const v = rate[k];
            if (v === null || v === undefined || v === "") skipped.push(k); else monthly += (spend[k] / 1e6) * Number(v);
          }
          const cap = capOf(c), capped = cap && monthly > cap;
          return { units: (capped ? cap : monthly) * 12, skipped, capped, cap };
        };
        const now = calc(cur);
        now.short = txShort(c);
        if (now.short.length) now.units = 0;
        const value = c.valueRp === null || c.valueRp === undefined ? null : now.units * c.valueRp;
        return { c, now, value, next: next ? { from: next.from, ...calc(next) } : null };
      });
      rows.sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || b.now.units - a.now.units);
      const label = Object.fromEntries([...calcForm.querySelectorAll("label")].map((l) => [l.querySelector("input").name, l.querySelector("span").textContent]));
      tbody.innerHTML = rows.map(({ c, now, value, next }) => {
        const notes = [];
        if (now.short.length) notes.push(`<strong>Syarat belum terpenuhi:</strong> kurang ${now.short.join(" dan ")} per bulan.`);
        if (now.capped && !now.short.length) notes.push(`Mencapai batas ${nf(now.cap)} ${escH(c.unit)}/bulan${suppBox.checked && c.supplementaryCap ? " (termasuk kartu tambahan)" : ""}.`);
        if (now.skipped.length) notes.push(`Tidak dihitung: ${now.skipped.map((k) => label[k]).join(", ")}.`);
        if (next) notes.push(`Mulai ${new Date(next.from + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}: ±${nf(next.units)} ${escH(c.unit)}/tahun.`);
        if (c.note) notes.push(escH(c.note));
        return `<tr${focus === c.slug ? ' class="calc-focus"' : ""}>
          <th scope="row"><a href="/review/${c.slug}/">${escH(c.name)}</a>${c.sample ? ' <span class="badge badge-sample">Contoh</span>' : ""}</th>
          <td><strong>${nf(now.units)}</strong> ${escH(c.unit)}</td>
          <td>${value === null ? "<span class=\"muted\">— (miles)</span>" : `<strong>${rp(value)}</strong>`}</td>
          <td>${c.fee ? rp(c.fee) : "Gratis"}</td>
          <td class="calc-note">${notes.join("<br>")}</td>
        </tr>`;
      }).join("") || `<tr><td colspan="5" class="muted">Belum ada kartu dengan data perolehan.</td></tr>`;
      plan(spend, label);
      const p = new URLSearchParams();
      if (focus) p.set("kartu", focus);
      for (const k of keys) if (spend[k]) p.set(k, spend[k]);
      if (owned.size) p.set("punya", [...owned].join(","));
      if (goal() === "miles") p.set("tujuan", "miles");
      if (suppBox.checked) p.set("tambahan", "1");
      const t = tx(); if (t.online !== 10) p.set("txOnline", t.online); if (t.offline !== 10) p.set("txOffline", t.offline);
      history.replaceState(null, "", `?${p}`);
    };
    calcForm.addEventListener("input", (e) => {
      const i = e.target; const pos = i.value.length - i.selectionStart;
      i.value = parse(i.value) ? nf(parse(i.value)) : "";
      i.setSelectionRange(Math.max(0, i.value.length - pos), Math.max(0, i.value.length - pos));
      run();
    });
    txBox.addEventListener("input", (e) => { if (e.target.type !== "checkbox") e.target.value = String(parse(e.target.value) || ""); run(); });
    run();
    document.querySelector(".calc-focus")?.scrollIntoView({ block: "center" });
  }).catch(() => { tbody.innerHTML = `<tr><td colspan="5">Data kalkulator tidak dapat dimuat.</td></tr>`; });
}

// ================= Counter pengunjung (Cloudflare Worker) =================
// Satu kunjungan per halaman per sesi browser; tanpa cookie.
if (window.MA_COUNTER) {
  const base = window.MA_COUNTER, path = location.pathname;
  const key = "ma-seen:" + path;
  let seen = !window.MA_COUNT_HIT;
  try { seen = seen || !!sessionStorage.getItem(key); } catch {}
  const req = seen
    ? fetch(`${base}/count?path=${encodeURIComponent(path)}`)
    : fetch(`${base}/hit`, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ path }) });
  req.then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return;
    if (!seen) try { sessionStorage.setItem(key, "1"); } catch {}
    const show = (el, n) => { if (el && n > 0) { el.querySelector("span").textContent = Number(n).toLocaleString("id-ID"); el.hidden = false; } };
    document.querySelectorAll("[data-views]").forEach((el) => { if (el.dataset.views === d.path) show(el, d.count); });
    show(document.querySelector("[data-views-total]"), d.total);
  }).catch(() => {});
}

// Indikator baca di garis pink bawah header (kiri→kanan) dan atas footer (kanan→kiri): penuh = sudah sampai akhir artikel / halaman tidak perlu discroll
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  const article = document.querySelector("article.article");
  let queued = false;
  const update = () => {
    queued = false;
    const vh = window.innerHeight;
    // Untuk artikel: dihitung sampai akhir artikel (bukan footer); halaman lain: sampai akhir halaman
    const end = article ? article.getBoundingClientRect().bottom + window.scrollY : document.documentElement.scrollHeight;
    const total = end - vh;
    const p = total <= 0 ? 1 : Math.min(1, Math.max(0, window.scrollY / total));
    document.documentElement.style.setProperty("--read", p.toFixed(4));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  addEventListener("load", queue);
  update();
})();

// Garis pink atas footer: kembali ke atas dengan halus
document.addEventListener("click", (e) => {
  const a = e.target.closest(".to-top");
  if (!a) return;
  e.preventDefault();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  document.querySelector(".logo")?.focus({ preventScroll: true });
});

// Tab indeks saham: geser otomatis agar tab yang aktif terlihat di layar sempit
(() => {
  const nav = document.querySelector(".sh-tabs"), cur = nav?.querySelector('[aria-current="page"]');
  if (nav && cur && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 16;
})();
