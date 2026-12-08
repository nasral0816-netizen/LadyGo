const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream");

const PORT = Number(process.env.PORT || 10000);
const REPO = "nasral0816-netizen/LadyGo";
const RELEASES_URL = "https://api.github.com/repos/" + REPO + "/releases?per_page=50";
const SITE_DIR = __dirname;
const ALLOWED_ORIGIN = "https://ladygo-download.onrender.com";
const RELEASE_CACHE_MS = 60 * 1000;
let releaseCache = null;
let releaseCacheAt = 0;
let releaseLookup = null;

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

function versionParts(value) {
  const match = String(value || "").replace(/^v/i, "").match(/^(\d+)\.(\d+)\.(\d+)$/);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(a, b) {
  const av = versionParts(a) || [0, 0, 0];
  const bv = versionParts(b) || [0, 0, 0];
  for (let i = 0; i < 3; i++) if (av[i] !== bv[i]) return bv[i] - av[i];
  return 0;
}

async function latestApk() {
  if (releaseCache && Date.now() - releaseCacheAt < RELEASE_CACHE_MS) return releaseCache;
  if (releaseLookup) return releaseLookup;

  releaseLookup = (async () => {
    try {
      const response = await fetch(RELEASES_URL, {
        headers: { "Accept": "application/vnd.github+json", "User-Agent": "LadyGo-Download-Gateway" },
        signal: AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error("GitHub releases returned " + response.status);
      const releases = await response.json();
      if (!Array.isArray(releases)) throw new Error("Invalid releases response");

      const candidates = releases
        .filter(r => !r.draft && !r.prerelease && versionParts(r.tag_name))
        .sort((a, b) => compareVersions(a.tag_name, b.tag_name));

      for (const release of candidates) {
        const version = String(release.tag_name).replace(/^v/i, "");
        const assets = (release.assets || []).filter(a => a.state === "uploaded" && typeof a.browser_download_url === "string");
        const asset = assets.find(a => a.name === "LadyGo." + version + ".apk")
          || assets.find(a => a.name === "LadyGo.apk")
          || assets.find(a => a.name === "app-release.apk")
          || assets.find(a => a.name.toLowerCase().endsWith(".apk"));
        if (asset) {
          releaseCache = { asset, version };
          releaseCacheAt = Date.now();
          return releaseCache;
        }
      }

      // Some automated releases publish a permanent "latest" tag instead of a versioned tag.
      const alias = releases.find(r => r.tag_name === "latest" && !r.draft && !r.prerelease);
      const aliasAsset = alias && (alias.assets || []).find(a =>
        a.state === "uploaded" && (a.name === "LadyGo.apk" || a.name.toLowerCase().endsWith(".apk"))
      );
      if (aliasAsset) {
        const target = String(alias.target_commitish || "");
        releaseCache = { asset: aliasAsset, version: "latest" };
        releaseCacheAt = Date.now();
        return releaseCache;
      }
      throw new Error("No uploaded APK asset found in stable releases");
    } catch (error) {
      if (releaseCache) {
        console.error("Release lookup failed; using cached APK metadata:", error.message);
        return releaseCache;
      }
      throw error;
    } finally {
      releaseLookup = null;
    }
  })();
  return releaseLookup;
}

const server = http.createServer(async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://localhost"); }
  catch { res.writeHead(400); return res.end("Bad request"); }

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
    if (url.pathname === "/api/version") {
      try {
        const { asset, version } = await latestApk();
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", ...headers });
        return res.end(JSON.stringify({ ok: true, version, filename: asset.name, size: asset.size }));
      } catch (error) {
        console.error("Version lookup failed:", error.message);
        res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", ...headers });
        return res.end(JSON.stringify({ ok: false, error: "APK temporarily unavailable" }));
      }
    }
    if (url.pathname !== "/api/apk") { res.writeHead(404); return res.end("Not found"); }

    try {
      const { asset, version } = await latestApk();
      const filename = asset.name;
      const upstreamHeaders = { "User-Agent": "LadyGo-Download-Gateway" };
      const range = req.headers.range;
      if (range) upstreamHeaders.Range = range;
      const file = await fetch(asset.browser_download_url, {
        headers: upstreamHeaders,
        redirect: "follow",
        signal: AbortSignal.timeout(180000)
      });
      if (!file.ok && file.status !== 206) throw new Error("APK upstream returned " + file.status);

      const outHeaders = {
        ...headers,
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="' + filename + '"',
        "Accept-Ranges": "bytes",
        "X-LadyGo-Version": version === "latest" ? "latest" : "v" + version,
        "Cache-Control": "public, max-age=300"
      };
      const actualLength = file.headers.get("content-length");
      const contentRange = file.headers.get("content-range");
      if (actualLength) outHeaders["Content-Length"] = actualLength;
      if (contentRange) outHeaders["Content-Range"] = contentRange;
      res.writeHead(file.status, outHeaders);
      if (!file.body) return res.end();
      pipeline(require("node:stream").Readable.fromWeb(file.body), res, err => {
        if (err && !res.destroyed) {
          console.error("APK stream failed:", err.message);
          res.destroy(err);
        }
      });
    } catch (error) {
      console.error("APK request failed:", error.message);
      if (!res.headersSent) {
        res.writeHead(503, { ...headers, "Content-Type": "text/plain; charset=utf-8", "Retry-After": "30", "Cache-Control": "no-store" });
        res.end("APK is temporarily unavailable. Please retry.");
      } else if (!res.destroyed) res.destroy(error);
    }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { res.writeHead(400); return res.end(); }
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
