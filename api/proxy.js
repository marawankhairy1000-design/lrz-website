// api/proxy.js — Vercel Serverless Function
// Node 18+ runtime, ESM or CJS both work. Using CJS for max compatibility.
const DISCORD_API = "https://discord.com/api/v10";

module.exports = async function handler(req, res) {
  // CORS preflight
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Discord-Token");
    res.status(204).end();
    return;
  }

  // Ambil path Discord dari query string (?path=/users/@me)
  // Rewrite /proxy/(.*) -> /api/proxy, jadi path asli ada di req.url
  // Kita pakai query param ?path=... dari frontend untuk simpel.
  const discordPath = req.query.path;
  if (!discordPath || typeof discordPath !== "string") {
    res.status(400).json({ error: "missing_path" });
    return;
  }

  // Whitelist: hanya path yang dimulai dengan / yang diizinkan
  if (!discordPath.startsWith("/")) {
    res.status(400).json({ error: "invalid_path" });
    return;
  }

  const token = req.headers["x-discord-token"] || "";
  const targetUrl = DISCORD_API + discordPath;

  // Baca body untuk method non-GET
  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    // Vercel sudah parse JSON body ke req.body
    body = req.body ? JSON.stringify(req.body) : undefined;
  }

  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = "Bot " + token;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body
    });

    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.send(text);
  } catch (err) {
    res.status(502).json({ error: "upstream_fail", message: err.message });
  }
};
