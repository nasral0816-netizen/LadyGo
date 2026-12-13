// Render deployment mirror of main: LadyGo direct APK gateway.
const http = require("node:http");
const https = require("node:https");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline, Readable } = require("node:stream");

const PORT = Number(process.env.PORT || 10000);
const REPO = "nasral0816-netizen/LadyGo";
const RELEASE_LATEST_URL = "https://github.com/" + REPO + "/releases/latest";
const SITE_DIR = __dirname;
const ALLOWED_ORIGIN = "https://ladygo-download.onrender.com";
const SUPABASE_HOST = "itlzvcklnxznrtaqjttc.supabase.co";
const SUPABASE_ORIGIN = "https://" + SUPABASE_HOST;
const SUPABASE_PREFIX = "/supabase";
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
function supabaseCors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, prefer, range, x-upsert, if-none-match, if-modified-since, cache-control",
    "Access-Control-Expose-Headers": "content-range, content-length, content-disposition, etag, location, accept-ranges",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

const SUPABASE_ALLOWED_PATH = /^\/(?:auth|rest|storage|functions|realtime)\/v1(?:\/|$)/;
const SUPABASE_REQUEST_HEADERS = new Set([
  "accept", "accept-profile", "authorization", "apikey", "cache-control",
  "content-profile", "content-type", "if-match", "if-modified-since",
  "if-none-match", "prefer", "range", "x-client-info", "x-supabase-api-version",
  "x-upsert", "origin", "user-agent"
]);

function rewriteSupabaseUrl(value) {
  if (!value) return value;
  try {
    const parsed = new URL(value);
    if (parsed.origin !== SUPABASE_ORIGIN) return value;
    return "https://ladygo-apk-gateway.onrender.com" + SUPABASE_PREFIX + parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return value;
  }
}

async function proxySupabaseHttp(req, res, url) {
  const corsHeaders = supabaseCors();
  Object.entries(corsHeaders).forEach(([key, value]) => res.setHeader(key, value));
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Method not allowed");
  }

  const upstreamPath = url.pathname.slice(SUPABASE_PREFIX.length) + url.search;
  const pathOnly = url.pathname.slice(SUPABASE_PREFIX.length);
  if (!SUPABASE_ALLOWED_PATH.test(pathOnly)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Supabase endpoint not allowed");
  }

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (SUPABASE_REQUEST_HEADERS.has(name.toLowerCase()) && value != null) {
      headers.set(name, Array.isArray(value) ? value.join(", ") : String(value));
    }
  }

  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    const init = {
      method: req.method,
      headers,
      redirect: "manual",
      signal: controller.signal
    };
    if (req.method !== "GET" && req.method !== "HEAD") {
      init.body = req;
      init.duplex = "half";
    }

    const upstream = await fetch(SUPABASE_ORIGIN + upstreamPath, init);
    const responseHeaders = { ...corsHeaders, "Cache-Control": "no-store" };
    for (const name of [
      "content-type", "content-range", "accept-ranges", "etag", "last-modified",
      "content-disposition", "retry-after", "x-request-id"
    ]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders[name] = value;
    }
    const location = upstream.headers.get("location");
    if (location) responseHeaders.location = rewriteSupabaseUrl(location);

    res.writeHead(upstream.status, responseHeaders);
    if (!upstream.body || req.method === "HEAD") return res.end();
    pipeline(Readable.fromWeb(upstream.body), res, error => {
      if (error && !res.destroyed) {
        console.error("Supabase proxy response stream failed:", error.message);
        res.destroy(error);
      }
    });
  } catch (error) {
    if (res.destroyed) return;
    console.error("Supabase proxy request failed:", error.message);
    if (!res.headersSent) {
      res.writeHead(502, { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ message: "LadyGo connection gateway is temporarily unavailable", code: "LADYGO_PROXY_UNAVAILABLE" }));
    } else {
      res.destroy(error);
    }
  }
}


async function latestApk() {
  if (releaseCache && Date.now() - releaseCacheAt < RELEASE_CACHE_MS) return releaseCache;
  if (releaseLookup) return releaseLookup;

  releaseLookup = (async () => {
    try {
      // Avoid GitHub's rate-limited REST API: resolve the public "latest release" page instead.
      const response = await fetch(RELEASE_LATEST_URL, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; LadyGo-Download/1.0)", "Accept": "text/html" },
        redirect: "follow",
        signal: AbortSignal.timeout(20000)
      });
      if (!response.ok) throw new Error("GitHub latest release page returned " + response.status);
      const html = await response.text();
      const finalUrl = response.url || RELEASE_LATEST_URL;
      const tagMatch = finalUrl.match(/\/releases\/tag\/([^/?#]+)/) || html.match(/\/releases\/tag\/([^"?#]+)/);
      if (!tagMatch) throw new Error("Could not resolve latest release tag");
      const tag = decodeURIComponent(tagMatch[1]);
      const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const assetMatches = [...html.matchAll(new RegExp('href="([^"]*\\/releases\\/download\\/' + escapedTag + '\\/[^"]+\\.apk(?:\\?[^"]*)?)"', "gi"))];
      const candidates = assetMatches.map(m => ({ url: m[1].replace(/&amp;/g, "&"), filename: decodeURIComponent(m[1].split("/").pop().split("?")[0]) }));
      let downloadUrl = candidates.find(item => /^LadyGo(?:\.\d+\.\d+\.\d+(?:\.\d+)?)?\.apk$/i.test(item.filename))?.url
        || candidates[0]?.url;
      if (!downloadUrl) {
        const version = tag.replace(/^v/i, "");
        const knownNames = ["LadyGo." + version + ".apk", "LadyGo.apk", "app-release.apk"];
        downloadUrl = "https://github.com/" + REPO + "/releases/download/" + encodeURIComponent(tag) + "/" + encodeURIComponent(knownNames[0]);
        // Try exact standard asset name first; the release HTML remains the source of truth when it exposes an asset link.
      }
      if (!/^https:\/\/github\.com\//.test(downloadUrl)) downloadUrl = "https://github.com" + downloadUrl;
      const filename = decodeURIComponent(new URL(downloadUrl).pathname.split("/").pop());
      releaseCache = { asset: { name: filename, browser_download_url: downloadUrl, size: null }, version: tag.replace(/^v/i, "") };
      releaseCacheAt = Date.now();
      return releaseCache;
    } catch (error) {
      const cacheAge = Date.now() - releaseCacheAt;
      const staleGraceMs = 5 * 60 * 1000;
      if (releaseCache && cacheAge <= RELEASE_CACHE_MS + staleGraceMs) {
        console.error("Latest release lookup failed; using only a recent cached APK:", error.message);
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

  if (url.pathname === SUPABASE_PREFIX || url.pathname.startsWith(SUPABASE_PREFIX + "/")) {
    return proxySupabaseHttp(req, res, url);
  }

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
      if (req.method === "HEAD") {
        res.writeHead(200, {
          ...headers,
          "Content-Type": "application/vnd.android.package-archive",
          "Content-Disposition": 'attachment; filename="' + asset.name + '"',
          "Accept-Ranges": "bytes",
          "X-LadyGo-Version": "v" + version,
          "Cache-Control": "no-store"
        });
        return res.end();
      }
      const upstreamHeaders = { "User-Agent": "Mozilla/5.0 (compatible; LadyGo-Download/1.0)" };
      if (req.headers.range) upstreamHeaders.Range = req.headers.range;
      let file = await fetch(asset.browser_download_url, {
        headers: upstreamHeaders,
        redirect: "follow",
        signal: AbortSignal.timeout(1800000)
      });
      // If the release page did not expose a usable asset URL, try the stable unversioned asset alias.
      if (file.status === 404 && asset.name.startsWith("LadyGo.")) {
        const fallback = RELEASE_LATEST_URL + "/download/" + encodeURIComponent(asset.name);
        file = await fetch(fallback, { headers: upstreamHeaders, redirect: "follow", signal: AbortSignal.timeout(1800000) });
      }
      if (!file.ok && file.status !== 206) throw new Error("APK upstream returned " + file.status);

      const outHeaders = {
        ...headers,
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="' + asset.name + '"',
        "Accept-Ranges": "bytes",
        "X-LadyGo-Version": "v" + version,
        "Cache-Control": "no-store"
      };
      const actualLength = file.headers.get("content-length");
      const contentRange = file.headers.get("content-range");
      if (actualLength) outHeaders["Content-Length"] = actualLength;
      if (contentRange) outHeaders["Content-Range"] = contentRange;
      res.writeHead(file.status, outHeaders);
      if (!file.body) return res.end();
      const upstream = require("node:stream").Readable.fromWeb(file.body);
      // Consume upstream errors explicitly so an aborted large download cannot crash the gateway.
      upstream.on("error", err => {
        console.error("APK upstream stream failed:", err.message);
      });
      pipeline(upstream, res, err => {
        if (err) {
          console.error("APK stream failed:", err.message);
          if (!res.destroyed) res.destroy();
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

server.on("upgrade", (req, socket, head) => {
  let url;
  try { url = new URL(req.url, "http://localhost"); }
  catch { socket.destroy(); return; }

  if (!url.pathname.startsWith(SUPABASE_PREFIX + "/realtime/v1/websocket")) {
    socket.destroy();
    return;
  }

  const upstreamPath = url.pathname.slice(SUPABASE_PREFIX.length) + url.search;
  const headers = {
    host: SUPABASE_HOST,
    connection: "Upgrade",
    upgrade: "websocket"
  };
  for (const name of [
    "sec-websocket-key", "sec-websocket-version", "sec-websocket-protocol",
    "sec-websocket-extensions", "authorization", "apikey", "origin", "user-agent"
  ]) {
    if (req.headers[name]) headers[name] = req.headers[name];
  }

  const upstreamRequest = https.request({
    hostname: SUPABASE_HOST,
    port: 443,
    method: "GET",
    path: upstreamPath,
    headers
  });

  upstreamRequest.setTimeout(30000, () => {
    upstreamRequest.destroy(new Error("Supabase Realtime handshake timed out"));
  });
  upstreamRequest.on("upgrade", (upstreamResponse, upstreamSocket, upstreamHead) => {
    const raw = upstreamResponse.rawHeaders || [];
    const lines = [];
    for (let i = 0; i < raw.length; i += 2) lines.push(raw[i] + ": " + raw[i + 1]);
    socket.write("HTTP/1.1 101 Switching Protocols\r\n" + lines.join("\r\n") + "\r\n\r\n");
    if (upstreamHead?.length) socket.write(upstreamHead);
    if (head?.length) upstreamSocket.write(head);
    socket.setNoDelay(true);
    upstreamSocket.setNoDelay(true);
    socket.on("error", () => upstreamSocket.destroy());
    upstreamSocket.on("error", () => socket.destroy());
    socket.on("close", () => upstreamSocket.destroy());
    upstreamSocket.on("close", () => socket.destroy());
    socket.pipe(upstreamSocket);
    upstreamSocket.pipe(socket);
  });
  upstreamRequest.on("response", upstreamResponse => {
    const raw = upstreamResponse.rawHeaders || [];
    const lines = [];
    for (let i = 0; i < raw.length; i += 2) lines.push(raw[i] + ": " + raw[i + 1]);
    socket.end("HTTP/1.1 " + upstreamResponse.statusCode + " " + (upstreamResponse.statusMessage || "Error") + "\r\n" + lines.join("\r\n") + "\r\n\r\n");
  });
  upstreamRequest.on("error", error => {
    console.error("Supabase Realtime proxy failed:", error.message);
    socket.destroy();
  });
  upstreamRequest.end();
});

server.listen(PORT, "0.0.0.0", () => console.log("LadyGo gateway listening on " + PORT));
