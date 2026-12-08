const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream");

const PORT = Number(process.env.PORT || 10000);
const REPO = "nasral0816-netizen/LadyGo";
const RELEASES_URL = "https://api.github.com/repos/" + REPO + "/releases?per_page=30";
const SITE_DIR = path.join(__dirname);
const ALLOWED_ORIGIN = "https://ladygo-download.onrender.com";

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin === ALLOWED_ORIGIN ? origin : ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range",
    "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Disposition, X-LadyGo-Version",
    "Vary": "Origin"
  };
}

async function latestApk() {
  const response = await fetch(RELEASES_URL, {
    headers: { "Accept": "application/vnd.github+json", "User-Agent": "LadyGo-Download-Gateway" },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error("GitHub releases returned " + response.status);
  const releases = await response.json();
  if (!Array.isArray(releases)) throw new Error("Invalid releases response");

  const candidates = releases
    .filter(r => !r.draft && !r.prerelease)
    .map(r => ({ release: r, version: String(r.tag_name || "").replace(/^v/i, "") }))
    .filter(x => /^\d+\.\d+\.\d+$/.test(x.version))
    .sort((a, b) => {
      const av = a.version.split(".").map(Number);
      const bv = b.version.split(".").map(Number);
      for (let i = 0; i < 3; i++) if (av[i] !== bv[i]) return bv[i] - av[i];
      return 0;
    });

  for (const item of candidates) {
    const name = "LadyGo." + item.version + ".apk";
    const asset = (item.release.assets || []).find(a =>
      a.name === name && a.state === "uploaded" && typeof a.browser_download_url === "string"
    );
    if (asset) return { release: item.release, asset, version: item.version };
  }
  throw new Error("No stable APK asset found");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const headers = cors(req.headers.origin || "");

  if (url.pathname.startsWith("/api/")) {
    Object.entries(headers).forEach(([k, v]) => res.setHeader(k, v));
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end("Method not allowed"); }

    if (url.pathname === "/api/health") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, service: "ladygo-apk-gateway" }));
    }

    if (url.pathname !== "/api/apk") { res.writeHead(404); return res.end("Not found"); }

    try {
      const { asset, version } = await latestApk();
      const filename = asset.name;
      const base = {
        ...headers,
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="' + filename + '"',
        "Content-Length": String(asset.size),
        "Accept-Ranges": "bytes",
        "X-LadyGo-Version": "v" + version,
        "Cache-Control": "no-store, no-cache, must-revalidate"
      };
      if (req.method === "HEAD") { res.writeHead(200, base); return res.end(); }

      const upstreamHeaders = { "User-Agent": "LadyGo-Download-Gateway" };
      const range = req.headers.range;
      if (range) upstreamHeaders.Range = range;
      const file = await fetch(asset.browser_download_url, {
        headers: upstreamHeaders,
        redirect: "follow",
        signal: AbortSignal.timeout(120000)
      });
      if (!file.ok && file.status !== 206) throw new Error("APK upstream returned " + file.status);

      const outHeaders = { ...base };
      const actualLength = file.headers.get("content-length");
      const contentRange = file.headers.get("content-range");
      if (actualLength) outHeaders["Content-Length"] = actualLength;
      if (contentRange) outHeaders["Content-Range"] = contentRange;
      res.writeHead(file.status, outHeaders);
      if (!file.body) return res.end();
      pipeline(require("node:stream").Readable.fromWeb(file.body), res, err => {
        if (err && !res.destroyed) res.destroy(err);
      });
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(502, { ...headers, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end("Не удалось подготовить APK. Попробуйте позже.");
      } else if (!res.destroyed) res.destroy(error);
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === "/") pathname = "/index.html";
  const target = path.resolve(SITE_DIR, "." + pathname);
  if (!target.startsWith(SITE_DIR + path.sep) && target !== SITE_DIR) { res.writeHead(403); return res.end(); }
  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, {
      "Content-Type": mime[path.extname(target).toLowerCase()] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": path.extname(target) === ".html" ? "no-cache" : "public, max-age=3600"
    });
    if (req.method === "HEAD") return res.end();
    pipeline(fs.createReadStream(target), res, error => { if (error && !res.destroyed) res.destroy(error); });
  });
});

server.listen(PORT, "0.0.0.0", () => console.log("LadyGo gateway listening on " + PORT));
