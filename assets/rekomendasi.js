// Rekomendasi kartu kredit dari ketikan pembaca — diproses sepenuhnya di browser (tanpa AI, tanpa kirim data).
// Ketikan dibaca dengan kata kunci → kebutuhan (intent) → setiap kartu dinilai dari data review di /rekomendasi.json.
(() => {
  const form = document.getElementById("rec-form");
  if (!form) return;
  const ta = document.getElementById("rec-text"), out = document.getElementById("rec-out");
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rp = (n) => "Rp" + Math.round(n).toLocaleString("id-ID");
  let cards = null;
  const load = async () => cards || (cards = await (await fetch(`/rekomendasi.json?v=${window.MA_BUILD || ""}`)).json());

  // Nilai per Rp1 juta belanja dalam Rupiah (miles dihitung ±Rp100/mile hanya untuk membandingkan)
  const perJuta = (c, key) => {
    if (!c.earn || !c.earn.rates) return 0;
    const units = Number(c.earn.rates[key] ?? c.earn.rates.lain ?? 0) || 0;
    if (c.earn.valueRp) return units * c.earn.valueRp;
    if (c.earn.milesPerUnit) return units * c.earn.milesPerUnit * 100;
    return /miles/i.test(c.earn.unit) ? units * 100 : 0;
  };
  const findPro = (c, terms) => c.pros.find((p) => !/^(welcome bonus|promo berlaku)/i.test(p) && terms.some((t) => p.toLowerCase().includes(t)));
  const has = (c, terms) => terms.some((t) => c.text.includes(t));

  // Kebutuhan yang bisa dikenali dari ketikan
  const INTENTS = [
    { id: "online", label: "Belanja online", re: /online|e-?commerce|marketplace|shopee|tokopedia|lazada|tiktok ?shop|langganan|netflix|spotify|youtube premium|gojek|grab|ojol|go-?food|grabfood/, rate: "online", terms: ["online"] },
    { id: "eko", label: "Blibli & tiket.com", re: /blibli|tiket\.?com|ranch market|farmers market|hello store|dekoruma/, terms: ["blibli", "tiket.com"], w: 3 },
    { id: "jpkr", label: "Jepang/Korea", re: /jepang|japan|tokyo|osaka|kyoto|korea|seoul|busan/, rate: "jpkr", terms: ["jepang", "korea"] },
    { id: "sg", label: "Singapura", re: /singapura|singapore/, rate: "sg", terms: ["singapura", "singapore"] },
    { id: "hk", label: "Hong Kong/China/Taiwan", re: /hong ?kong|china|cina|tiongkok|taiwan|macau/, rate: "hkcntw", terms: ["hong kong", "china", "taiwan"] },
    { id: "travel", label: "Sering ke luar negeri", re: /luar negeri|traveling|travelling|\btravel|liburan|jalan-jalan|wisata|overseas|abroad/, terms: ["luar negeri", "perjalanan", "travel", "lounge", "miles"], w: 1 },
    { id: "miles", label: "Kumpulkan miles", re: /miles|krisflyer|singapore airlines|cathay|garuda|terbang|pesawat|airline|maskapai/, test: (c) => c.miles, terms: ["miles", "krisflyer"], w: 2.5 },
    { id: "cathay", label: "Cathay Pacific / Asia Miles", re: /cathay|asia ?miles|oneworld/, terms: ["cathay", "asia miles"], w: 4 },
    { id: "krisflyer", label: "KrisFlyer / Singapore Airlines", re: /krisflyer|singapore airlines|star alliance/, terms: ["krisflyer"], w: 4 },
    { id: "lounge", label: "Akses lounge bandara", re: /lounge|ruang tunggu bandara/, test: (c) => c.lounge, terms: ["lounge"], w: 2.5 },
    { id: "cashback", label: "Cashback", re: /cashback|potongan tagihan|uang kembali/, test: (c) => c.cashback, terms: ["cashback"], w: 2.5 },
    { id: "nofee", label: "Tanpa/ringan iuran", re: /tanpa iuran|bebas iuran|gratis iuran|iuran gratis|(tidak|gak|ga|nggak|ngga|enggak) (mau |ingin )?(bayar )?iuran|iuran (yang )?(murah|rendah|kecil|ringan)|no annual fee|free annual|gratis selamanya/ },
    { id: "qris", label: "Bayar pakai QRIS", re: /qris/, terms: ["qris"], w: 2.5, test: (c) => c.text.includes("qris") && !/(tidak|belum) (bisa|dapat)[^.\n]{0,40}qris/.test(c.text) },
    { id: "cicilan", label: "Cicilan", re: /cicilan|nyicil|installment|0 ?%/, terms: ["cicilan"], w: 1 },
    { id: "dining", label: "Restoran & hotel", re: /restoran|resto\b|makan di luar|kuliner|kafe|cafe|hotel|nginep|menginap/, terms: ["restoran", "hotel"], w: 2 },
    { id: "coffee", label: "Starbucks/kopi", re: /starbucks|ngopi|\bkopi\b/, terms: ["starbucks"], w: 2 },
    { id: "mu", label: "Fans Manchester United", re: /manchester|\bmu\b|man ?utd|sepak ?bola|liga inggris|premier league/, terms: ["manchester united"], w: 3 },
    { id: "daily", label: "Belanja harian/offline", re: /harian|sehari-hari|supermarket|minimarket|offline|belanja bulanan|groceries|indomaret|alfamart/, rate: "umum", terms: ["offline", "harian"] },
    { id: "first", label: "Kartu kredit pertama", re: /kartu (kredit )?pertama|belum (pernah )?punya kartu kredit(?! ?(bca|dbs|maybank|bank))|pemula|pertama kali punya|baru mau punya/ },
  ];
  const ISSUERS = [["BCA", /\bbca\b/], ["DBS", /\bdbs\b|digibank/], ["MAYBANK", /maybank/]];
  const NETWORKS = [["visa", /\bvisa\b/], ["mastercard", /master ?card/], ["jcb", /\bjcb\b/], ["unionpay", /union ?pay/]];

  const num = (s) => parseFloat(String(s).replace(/\.(?=\d{3}\b)/g, "").replace(",", "."));
  const toJuta = (n, unit) => (/rb|ribu|k$/i.test(unit || "") ? n / 1000 : /juta|jt/i.test(unit || "") ? n : n >= 100000 ? n / 1e6 : n);
  const parse = (raw) => {
    const t = " " + raw.toLowerCase().replace(/\s+/g, " ") + " ";
    const intents = INTENTS.filter((i) => i.re.test(t));
    let income = null, spend = null;
    const inc = t.match(/(gaji|penghasilan|pendapatan|income|salary|gajian)[^0-9]{0,25}(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|rb|ribu|k)?([^.,;]{0,12}(tahun|thn))?/);
    if (inc) { income = toJuta(num(inc[2]), inc[3]); if (inc[5]) income /= 12; }
    else if (/\bumr\b|\bump\b/.test(t)) income = 5;
    const sp = t.match(/(belanja|transaksi|pengeluaran|spend|pakai kartu)[^0-9]{0,25}(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(juta|jt|rb|ribu|k)/);
    if (sp) spend = toJuta(num(sp[2]), sp[3]) * 1e6;
    const tb = t.replace(/(belum|sudah) (pernah )?punya kartu (kredit )?(bca|dbs|maybank)|nasabah baru (bca|dbs|maybank)/g, " ");
    const issuer = ISSUERS.filter(([, re]) => re.test(tb)).map(([n]) => n);
    const network = NETWORKS.filter(([, re]) => re.test(t)).map(([n]) => n);
    const notBCA = /belum (pernah )?punya kartu (kredit )?bca|nasabah baru bca|belum punya kartu kredit\b/.test(t);
    const hasBCA = /sudah punya kartu (kredit )?bca|punya kartu (kredit )?bca/.test(t) && !notBCA;
    return { intents, income, spend, issuer, network, notBCA, hasBCA, first: intents.some((i) => i.id === "first") };
  };

  const score = (c, q) => {
    let s = 0; const why = [], warn = [];
    // kartu otomatis (KKI) tidak diajukan terpisah
    if (c.auto && !q.intents.some((i) => i.id === "qris")) return null;
    for (const i of q.intents) {
      if (i.id === "nofee") {
        // Patokan: iuran TAHUN KEDUA dst (gratis tahun pertama tidak dihitung sebagai keunggulan)
        const f = c.fee, yr2 = f ? `${rp(f)}/tahun mulai tahun kedua` : "";
        if (f === 0) { s += 6; why.push("Bebas iuran tahunan selamanya"); }
        else if (f === null && c.feeWaiver) { s += 4.5; why.push(c.feeWaiver.length > 110 ? "Bebas iuran tahun kedua dst dengan syarat transaksi ringan" : c.feeWaiver); }
        else if (f !== null && f <= 150000) { s += 4; why.push(`Iuran ringan: ${yr2}`); }
        else if (f !== null && f <= 300000) { s += 2; why.push(`Iuran cukup ringan: ${yr2}`); }
        else if (f !== null && f <= 500000) { s += 0; warn.push(`Iuran ${yr2}`); }
        else if (f) { s -= 4; warn.push(`Iuran ${yr2}${c.feeWaiver ? " (bisa diajukan penghapusan dengan syarat transaksi)" : ""}`); }
        continue;
      }
      if (i.id === "first") {
        if (c.income !== null && c.income <= 3) { s += 1.5; why.push(`Syarat penghasilan ringan (${c.incomeText})`); }
        if (c.fee !== null && c.fee <= 150000) s += 1;
        continue;
      }
      if (i.rate) {
        const v = perJuta(c, i.rate), base = perJuta(c, "lain") || perJuta(c, "umum");
        if (v > 0) {
          s += Math.min(5, (v / 1e4) * 1.5) + (v > base ? 1 : 0);
          const pro = findPro(c, i.terms);
          if (pro) why.push(pro); else if (v > base) why.push(`Reward lebih besar untuk ${i.label.toLowerCase()}`);
        } else if (has(c, i.terms)) { s += 1; const pro = findPro(c, i.terms); if (pro) why.push(pro); }
        continue;
      }
      if (i.id === "miles") {
        if (c.miles === "native") { s += 3.5; why.push(findPro(c, ["miles", "krisflyer"]) || "Langsung mengumpulkan miles"); }
        else if (c.miles === "convert") { s += 1.2; why.push(`${c.earn.unit.replace(/\s*\(Rp\)/, "")} bisa ditukar ke miles`); }
        continue;
      }
      const ok = i.test ? i.test(c) : has(c, i.terms || []);
      if (ok) { s += i.w || 2; const pro = findPro(c, i.terms || []) || (i.id === "lounge" ? `Lounge: ${c.loungeText}` : ""); why.push(pro || i.label); }
    }
    if (q.issuer.length) { if (q.issuer.includes(c.issuer)) s += 2; else s -= 0.5; }
    if (q.network.length && q.network.some((n) => c.network.toLowerCase().includes(n))) { s += 1.5; why.push(`Jaringan ${c.network}`); }
    // Welcome Bonus yang relevan
    const wb = c.welcome.filter((w) => !(c.issuer === "BCA" && q.hasBCA && w.eligKey === "ntc"));
    if (wb.length && (q.first || q.notBCA || c.issuer !== "BCA" || !q.hasBCA)) { s += 0.5 * Math.min(2, wb.length); }
    if (c.issuer === "BCA" && q.hasBCA && c.welcome.some((w) => w.eligKey === "ntc")) warn.push("Welcome Bonus NTC tidak berlaku karena Anda sudah punya kartu kredit BCA");
    // Syarat penghasilan
    let eligible = true;
    if (q.income !== null && c.income !== null && c.income > q.income + 0.01) { eligible = false; warn.unshift(`Syarat penghasilan ${c.incomeText}`); }
    if (c.auto) warn.push("Didapat otomatis saat mengajukan kartu kredit BCA — tidak diajukan terpisah");
    if (c.earn?.next) warn.push(`Perolehan ${c.earn.unit.replace(/\s*\(Rp\)/, "")} berubah mulai ${new Date(c.earn.next.from + "T00:00:00").toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })} — cek review`);
    // Estimasi reward bulanan
    let est = "";
    if (q.spend && c.earn?.rates) {
      const keys = q.intents.filter((i) => i.rate).map((i) => i.rate);
      const ks = keys.length ? keys : ["umum"];
      let units = ks.reduce((a, k) => a + (q.spend / ks.length) * (Number(c.earn.rates[k] ?? c.earn.rates.lain ?? 0) || 0) / 1e6, 0);
      if (c.earn.valueRp) { let v = units * c.earn.valueRp; if (c.earn.monthlyCap) v = Math.min(v, c.earn.monthlyCap); est = `± ${rp(v)}/bulan dalam bentuk ${c.earn.unit.replace(/\s*\(Rp\)/, "")}`; }
      else if (c.earn.milesPerUnit) est = `± ${Math.round(units * c.earn.milesPerUnit).toLocaleString("id-ID")} miles/bulan`;
      if (c.earn.valueRp && c.earn.milesPerUnit && q.intents.some((i) => i.id === "miles")) est += ` (± ${Math.round(units * c.earn.milesPerUnit).toLocaleString("id-ID")} miles bila ditukar)`;
      else if (/miles/i.test(c.earn.unit)) est = `± ${Math.round(units).toLocaleString("id-ID")} miles/bulan`;
    }
    return { c, s: s - warn.length * 0.2, rel: why.length > 0, why: [...new Set(why)].slice(0, 4), warn, eligible, est, wb };
  };

  const render = (q, list) => {
    const chips = [
      ...q.intents.map((i) => i.label),
      ...(q.income !== null ? [`Penghasilan ± ${rp(q.income * 1e6)}/bulan`] : []),
      ...(q.spend ? [`Belanja ± ${rp(q.spend)}/bulan`] : []),
      ...q.issuer.map((b) => `Bank: ${b}`), ...q.network.map((n) => `Jaringan: ${n}`),
      ...(q.notBCA ? ["Belum punya kartu kredit BCA"] : []), ...(q.hasBCA ? ["Sudah punya kartu kredit BCA"] : []),
    ];
    if (!chips.length) {
      out.innerHTML = `<div class="rec-empty"><p><strong>Kami belum menangkap kebutuhan Anda.</strong> Coba sebutkan kebiasaan belanja (misalnya <em>belanja online</em>, <em>liburan ke Jepang</em>), keinginan (<em>cashback</em>, <em>miles</em>, <em>tanpa iuran</em>), atau penghasilan (<em>gaji 8 juta</em>). Bisa juga pakai tombol di atas.</p></div>`;
      return;
    }
    const ok = list.filter((x) => x.eligible && x.rel).sort((a, b) => b.s - a.s);
    const no = list.filter((x) => !x.eligible && x.rel).sort((a, b) => b.s - a.s);
    const top = ok.slice(0, 3);
    const card = (x, i) => `<article class="rec-card${i === 0 ? " is-best" : ""}">
      ${x.c.img ? `<a class="rec-img" href="${x.c.url}"><img src="${esc(x.c.img)}" alt="" loading="lazy"></a>` : ""}
      <div class="rec-body">
        <p class="rec-rank">${i === 0 ? "🏆 Paling cocok" : `#${i + 1}`}</p>
        <h3><a href="${x.c.url}">${esc(x.c.name)}</a></h3>
        <p class="rec-price">${esc(x.c.price)}</p>
        ${x.why.length ? `<ul class="rec-why">${x.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : `<p class="muted">Cocok secara umum dengan kebutuhan Anda.</p>`}
        ${x.est ? `<p class="rec-est">🧮 Estimasi reward: <strong>${esc(x.est)}</strong></p>` : ""}
        ${x.wb.length ? `<p class="rec-wb">🎉 ${x.wb.map((w) => `${esc(w.title)}${w.elig ? ` <small>(${esc(w.elig)})</small>` : ""}`).join(" · ")}</p>` : ""}
        ${x.warn.length ? `<ul class="rec-warn">${x.warn.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
        <div class="rec-actions"><a class="btn btn-sm" href="${x.c.url}">Baca review</a>${x.c.earn ? `<a class="btn btn-sm btn-ghost" href="/kalkulator/?kartu=${x.c.slug}">🧮 Hitung poin</a>` : ""}${x.c.contact ? `<a class="btn btn-sm btn-ghost" href="${x.c.url}#kontak">💬 Hubungi marketing</a>` : ""}</div>
      </div>
    </article>`;
    out.innerHTML = `<section class="rec-result">
      <p class="rec-understood"><span>Yang kami tangkap:</span> ${chips.map((c) => `<span class="rec-tag">${esc(c)}</span>`).join("")}</p>
      ${top.length ? `<div class="rec-list">${top.map(card).join("")}</div>` : `<p><strong>${no.length ? "Belum ada kartu yang memenuhi syarat penghasilan yang Anda sebutkan." : "Belum ada kartu di situs ini yang cocok dengan kebutuhan tersebut."}</strong> Coba tambahkan kebutuhan lain, atau lihat <a href="/kategori/kartu-kredit/">semua review kartu kredit</a>.</p>`}
      ${ok.length > 3 ? `<details class="rec-more"><summary>Lihat ${ok.length - 3} kartu lain</summary><ul>${ok.slice(3).map((x) => `<li><a href="${x.c.url}">${esc(x.c.name)}</a>${x.why[0] ? ` — ${esc(x.why[0])}` : ""}</li>`).join("")}</ul></details>` : ""}
      ${no.length ? `<details class="rec-more"><summary>${no.length} kartu belum memenuhi syarat penghasilan</summary><ul>${no.map((x) => `<li><a href="${x.c.url}">${esc(x.c.name)}</a> — ${esc(x.warn[0])}</li>`).join("")}</ul></details>` : ""}
    </section>`;
    out.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const run = async () => {
    const raw = ta.value.trim();
    const q = parse(raw);
    const list = (await load()).map((c) => score(c, q)).filter(Boolean);
    render(q, list);
    try { const u = new URL(location.href); if (raw) u.searchParams.set("q", raw); else u.searchParams.delete("q"); history.replaceState(null, "", u); } catch {}
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); run(); });
  document.querySelectorAll(".rec-chip").forEach((b) => b.addEventListener("click", () => {
    const add = b.dataset.add;
    if (!ta.value.toLowerCase().includes(add.toLowerCase())) ta.value = (ta.value.trim() ? ta.value.trim().replace(/[.,;]?$/, ", ") : "") + add;
    ta.focus();
  }));
  // Bisa dibagikan: /rekomendasi/?q=...
  const q0 = new URLSearchParams(location.search).get("q");
  if (q0) { ta.value = q0; run(); }
})();
