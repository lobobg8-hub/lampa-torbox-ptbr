// Worker lampa-dublado (uso pessoal): plugin, API v1, proxy TorBox, CORS allowlist.
// Secrets opcionais (Cloudflare > Worker > Settings > Variables and Secrets):
//   TORBOX_KEY     - chave TorBox; se definida, o plugin nao precisa guardar chave.
//   PERSONAL_TOKEN - se definido, /v1/* e /torbox/* exigem header X-Personal-Token.
const PLUGIN_URL = "https://raw.githubusercontent.com/lobobg8-hub/lampa-torbox-ptbr/main/plugin.js";
const ALLOW = new Set(["api.torbox.app", "jacred.xyz", "jr.maxvol.pro"]);
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, X-Api-Key, X-Personal-Token, Content-Type, Accept, Range"};
const VERSION = "2.0.0";

function json(data, status) {
  status = status || 200;
  return new Response(JSON.stringify({ok: status < 400, data: status < 400 ? data : null,
    error: status < 400 ? null : data, request_id: crypto.randomUUID()}),
    {status: status || 200, headers: {...CORS, "Content-Type": "application/json; charset=utf-8"}});
}
function authorized(req, env) {
  if (!env || !env.PERSONAL_TOKEN) return true;
  return req.headers.get("x-personal-token") === env.PERSONAL_TOKEN;
}

export default { async fetch(req, env) {
  const u = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, {headers: CORS});

  if (u.pathname === "/health")
    return json({status: "ok", version: VERSION, torbox_configured: !!(env && env.TORBOX_KEY)});

  if ((u.pathname === "/plugin.js" || u.pathname === "/") && !u.searchParams.get("url")) {
    const r = await fetch(PLUGIN_URL, {cf: {cacheTtl: 60}});
    return new Response(await r.text(), {headers: {...CORS, "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store"}});
  }

  if (u.pathname.startsWith("/v1/") || u.pathname.startsWith("/torbox/")) {
    if (!authorized(req, env))
      return json({code: "UNAUTHORIZED", message: "Token pessoal inválido ou ausente."}, 401);
  }

  if (u.pathname === "/v1/providers")
    return json([
      {id: "torrentio-brazuca", kind: "torrent", language: "pt-BR", requires_debrid: true},
      {id: "torrentio-global", kind: "torrent", language: null, requires_debrid: true},
      {id: "opensubtitles", kind: "subtitles", language: "pt-BR", requires_debrid: false}
    ]);

  if (u.pathname === "/v1/debrid/status")
    return json({configured: !!(env && env.TORBOX_KEY), provider: "torbox"});

  if (u.pathname === "/v1/sources") {
    const type = u.searchParams.get("type"), id = u.searchParams.get("id") || "";
    if (!["movie", "series"].includes(type) || !/^tt\d+(:\d+:\d+)?$/.test(id))
      return json({code: "BAD_REQUEST", message: "type=movie|series e id=tt... obrigatórios."}, 400);
    const bases = ["https://torrentio.strem.fun/brazuca/stream/", "https://torrentio.strem.fun/stream/"];
    const results = await Promise.all(bases.map(async (b) => {
      try {
        const r = await fetch(b + type + "/" + id + ".json",
          {headers: {"User-Agent": "Mozilla/5.0", "Accept": "application/json"}});
        if (!r.ok) return [];
        return (await r.json()).streams || [];
      } catch (e) { return []; }
    }));
    const seen = new Set(), sources = [];
    for (const s of results.flat()) {
      if (!s.infoHash || seen.has(s.infoHash)) continue;
      seen.add(s.infoHash);
      const t = (s.title || s.name || "");
      sources.push({id: s.infoHash, title: t.split("\n")[0], provider: "torrentio",
        kind: "torrent", transport: "magnet", info_hash: s.infoHash, file_idx: s.fileIdx ?? null,
        language: /dublado|dual|portugu/i.test(t) ? "pt-BR" : null,
        quality: (t.match(/2160p|1080p|720p|480p/i) || [null])[0],
        requires_debrid: true, requires_external_player: false, expires_at: null});
    }
    return json({sources});
  }

  let target = null;
  if (u.pathname.startsWith("/torbox/")) target = "https://api.torbox.app/" + u.pathname.slice(8) + u.search;
  else if (u.searchParams.get("url")) {
    let t;
    try { t = new URL(u.searchParams.get("url")); } catch (e) { return json({code:"BAD_URL",message:"URL inválida."},400); }
    if (t.protocol !== "https:" || !ALLOW.has(t.hostname))
      return json({code: "HOST_NOT_ALLOWED", message: "Host não permitido."}, 403);
    target = t.toString();
  }
  if (!target) return json({code: "NOT_FOUND", message: "Rotas: /health, /plugin.js, /v1/providers, /v1/sources, /v1/debrid/status, /torbox/*"}, 404);

  const headers = new Headers(req.headers);
  headers.delete("host"); headers.delete("origin"); headers.delete("cookie"); headers.delete("x-personal-token");
  const k = headers.get("x-api-key");
  if (k && !headers.get("authorization")) headers.set("authorization", "Bearer " + k);
  if (!headers.get("authorization") && env && env.TORBOX_KEY && target.startsWith("https://api.torbox.app/"))
    headers.set("authorization", "Bearer " + env.TORBOX_KEY);
  headers.delete("x-api-key");
  const r = await fetch(target, {method: req.method, headers,
    body: ["GET", "HEAD"].includes(req.method) ? undefined : req.body});
  const out = new Headers(r.headers);
  for (const [a, b] of Object.entries(CORS)) out.set(a, b);
  out.delete("set-cookie");
  return new Response(r.body, {status: r.status, headers: out});
}};
