// api/proxy.js — Vercel Serverless Function
// Proxy ke Discord API v10. Token dikirim via header X-Discord-Token.
// Path Discord dikirim via query ?path=/users/@me

const DISCORD_API = "https://discord.com/api/v10";

module.exports = async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Discord-Token");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  // DEBUG endpoint
  if (req.query && req.query.debug === "1") {
    const t = req.headers["x-discord-token"] || "";
    res.status(200).json({
      token_len: t.length,
      token_prefix: t.slice(0, 8),
      token_has_space: /\s/.test(t),
      token_has_newline: /[\r\n]/.test(t),
      token_ascii_ok: /^[\x21-\x7e]+$/.test(t),
      header_received: !!req.headers["x-discord-token"],
      method: req.method
    });
    return;
  }

  const discordPath = req.query && req.query.path;
  if (!discordPath || typeof discordPath !== "string" || !discordPath.startsWith("/")) {
    res.status(400).json({ error: "invalid_path" });
    return;
  }

  const token = (req.headers["x-discord-token"] || "").trim();
  if (!token) {
    res.status(401).json({ error: "missing_token" });
    return;
  }

  const targetUrl = DISCORD_API + discordPath;

  let body;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = req.body ? JSON.stringify(req.body) : undefined;
  }

  const headers = {
    "Authorization": "Bot " + token,
    "Content-Type": "application/json"
  };

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body
    });

    const text = await upstream.text();

    if (upstream.status === 401) {
      res.status(401).json({
        error: "discord_401",
        discord_response: text,
        hint: "Token invalid atau bukan Bot token. Ambil dari Developer Portal > Bot > Reset Token.",
        token_len_received: token.length,
        token_prefix: token.slice(0, 8)
      });
      return;
    }

    res.status(upstream.status);
    res.setHeader("Content-Type", "application/json");
    res.send(text);
  } catch (err) {
    res.status(502).json({ error: "upstream_fail", message: err.message });
  }
};
