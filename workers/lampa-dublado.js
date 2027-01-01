// Worker lampa-dublado: serve o plugin (GitHub raw), proxy TorBox e CORS proxy allowlist.
// Deploy: Cloudflare Workers, nome lampa-dublado. Sem secrets: a chave TorBox vai do cliente.
const PLUGIN_URL = "https://raw.githubusercontent.com/lobobg8-hub/lampa-torbox-ptbr/main/plugin.js";
const ALLOW = new Set(["api.torbox.app", "jacred.xyz", "jr.maxvol.pro"]);
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, X-Api-Key, Content-Type, Accept, Range"};
export default { async fetch(req) {
  const u = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
  if ((u.pathname === "/plugin.js" || u.pathname === "/") && !u.searchParams.get("url")) {
    const r = await fetch(PLUGIN_URL, {cf: {cacheTtl: 60}});
    return new Response(await r.text(), {headers: {...CORS, "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store"}});
  }
  let target = null;
  if (u.pathname.startsWith("/torbox/")) target = "https://api.torbox.app/" + u.pathname.slice(8) + u.search;
  else if (u.searchParams.get("url")) {
    const t = new URL(u.searchParams.get("url"));
    if (t.protocol !== "https:" || !ALLOW.has(t.hostname)) return new Response("host não permitido", {status: 403, headers: CORS});
    target = t.toString();
  }
  if (!target) return new Response("lampa-dublado: /plugin.js, /torbox/*, ?url=", {headers: CORS});
  const headers = new Headers(req.headers);
  headers.delete("host"); headers.delete("origin"); headers.delete("cookie");
  const k = headers.get("x-api-key");
  if (k && !headers.get("authorization")) headers.set("authorization", "Bearer " + k);
  const r = await fetch(target, {method: req.method, headers, body: ["GET","HEAD"].includes(req.method) ? undefined : req.body});
  const out = new Headers(r.headers);
  for (const [a,b] of Object.entries(CORS)) out.set(a,b);
  out.delete("set-cookie");
  return new Response(r.body, {status: r.status, headers: out});
}};
