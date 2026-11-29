// Counter pengunjung michael.asia
//   POST /hit   (body: {"path":"/review/x/"})  → tambah 1 untuk halaman & total, kembalikan hitungan
//   GET  /count?path=/review/x/               → hanya baca hitungan
// Tidak memakai cookie dan tidak menyimpan IP/data pribadi; yang disimpan hanya path + jumlah.
const TOTAL = "#total";
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp|telegram/i;

const cleanPath = (p) => {
  p = String(p || "").split(/[?#]/)[0];
  if (!p.startsWith("/") || p.length > 200 || !/^\/[A-Za-z0-9\-._~/%]*$/.test(p)) return null;
  return p.endsWith("/") || /\.[a-z0-9]+$/i.test(p) ? p : p + "/";
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0] || "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    const json = (body, status = 200, extra = {}) =>
      new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors, ...extra } });

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const counts = async (path) => {
      const { results } = await env.DB.prepare("SELECT path, n FROM views WHERE path IN (?1, ?2)").bind(path, TOTAL).all();
      const m = Object.fromEntries(results.map((r) => [r.path, r.n]));
      return { path, count: m[path] || 0, total: m[TOTAL] || 0 };
    };

    if (url.pathname === "/hit" && req.method === "POST") {
      if (!allowed.includes(origin)) return json({ error: "origin tidak diizinkan" }, 403);
      let body = {};
      try { body = JSON.parse(await req.text()); } catch {}
      const path = cleanPath(body.path);
      if (!path) return json({ error: "path tidak valid" }, 400);
      if (!BOT.test(req.headers.get("User-Agent") || "")) {
        const up = "INSERT INTO views (path, n) VALUES (?1, 1) ON CONFLICT(path) DO UPDATE SET n = n + 1";
        await env.DB.batch([env.DB.prepare(up).bind(path), env.DB.prepare(up).bind(TOTAL)]);
      }
      return json(await counts(path), 200, { "Cache-Control": "no-store" });
    }

    if (url.pathname === "/count" && req.method === "GET") {
      const path = cleanPath(url.searchParams.get("path") || "/");
      if (!path) return json({ error: "path tidak valid" }, 400);
      return json(await counts(path), 200, { "Cache-Control": "public, max-age=60" });
    }

    if (url.pathname === "/") return json({ ok: true, service: "michael.asia counter" });
    return json({ error: "tidak ditemukan" }, 404);
  },
};
