const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream");
const UPSTREAM = "https://itlzvcklnxznrtaqjttc.supabase.co";
const ROOT = __dirname;
const MIME = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon",".txt":"text/plain; charset=utf-8"};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));
  if (url.pathname === "/healthz") { res.writeHead(200, {"content-type":"application/json","cache-control":"no-store"}); return res.end(JSON.stringify({ok:true,service:"ladygo-website"})); }
  if (url.pathname === "/supabase" || url.pathname.startsWith("/supabase/")) {
    const headers = {...req.headers, host: new URL(UPSTREAM).host, origin: undefined};
    delete headers["accept-encoding"];
    try {
      const upstream = await fetch(UPSTREAM + url.pathname.slice(9) + url.search, {method:req.method, headers, body:["GET","HEAD"].includes(req.method)?undefined:req, duplex:"half", redirect:"manual"});
      res.writeHead(upstream.status, Object.fromEntries(upstream.headers));
      if (!upstream.body || req.method === "HEAD") return res.end();
      return pipeline(require("node:stream").Readable.fromWeb(upstream.body), res, () => {});
    } catch (e) { res.writeHead(502, {"content-type":"application/json","cache-control":"no-store"}); return res.end(JSON.stringify({message:"LadyGo API gateway could not reach Supabase",code:"LADYGO_GATEWAY_ERROR"})); }
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end("Bad request"); }
  const file = path.resolve(ROOT, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT,"index.html")) { res.writeHead(403); return res.end("Forbidden"); }
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404, {"content-type":"text/plain; charset=utf-8"}); return res.end("Not found"); }
    res.writeHead(200, {"content-type":MIME[path.extname(file).toLowerCase()] || "application/octet-stream","cache-control":path.extname(file)===".html"?"no-cache":"public, max-age=3600"});
    if (req.method === "HEAD") return res.end();
    pipeline(fs.createReadStream(file), res, () => {});
  });
});
const port = Number(process.env.PORT || 8080);
server.listen(port, "0.0.0.0", () => console.log("LadyGo website listening on " + port));
