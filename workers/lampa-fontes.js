const BASES = ["https://torrentio.strem.fun/brazuca", "https://torrentio.strem.fun"];
const CORS = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"*"};
const UA = {"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36","Accept":"application/json"};
export default { async fetch(req) { const u = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
  if (u.pathname === "/plugin.js" || u.pathname === "/") {
    try {
      const r = await fetch("https://lampa-dublado.lobobg8.workers.dev/plugin.js", {headers: UA});
      if (!r.ok) throw new Error("upstream " + r.status);
      let js = await r.text();
      js = js.split("https://torrentio.strem.fun/brazuca/stream/").join(u.origin + "/stream/");
      js = js.split("https://torrentio.strem.fun/stream/").join(u.origin + "/stream/");
      return new Response(js, {headers: {...CORS, "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store"}});
    } catch (e) {
      const loader = "(function(){var s=document.createElement('script');s.src='https://lampa-dublado.lobobg8.workers.dev/plugin.js';document.head.appendChild(s);})();";
      return new Response(loader, {headers: {...CORS, "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store"}});
    }
  }
  if (u.pathname.startsWith("/stream/")) {
    const errs = [];
    const parts = await Promise.all(BASES.map(async b => {
      try { const r = await fetch(b + u.pathname, {headers: UA}); const t = await r.text();
        if (!r.ok) { errs.push(b + " HTTP " + r.status + " " + t.slice(0,120)); return []; }
        return JSON.parse(t).streams || [];
      } catch (e) { errs.push(b + " " + e.message); return []; }
    }));
    const seen = new Set(), streams = [];
    for (const s of parts.flat()) { if (s.infoHash && !seen.has(s.infoHash)) { seen.add(s.infoHash); streams.push(s); } }
    const out = {streams}; if (u.searchParams.get("debug")) out.errs = errs;
    return Response.json(out, {headers: CORS});
  }
  return new Response("lampa-fontes: /plugin.js ou /stream/movie/tt....json", {headers: CORS});
}};
