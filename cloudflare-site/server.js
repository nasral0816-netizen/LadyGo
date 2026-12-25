const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline, Readable } = require("node:stream");

const UPSTREAM = "https://itlzvcklnxznrtaqjttc.supabase.co";
const ROOT = __dirname;
const HTTPS_HOSTS = new Set([
  "ladygo-kav.ru",
  "www.ladygo-kav.ru",
  "ladygo.up.railway.app"
]);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function secureHeaders(isHttps, additional = {}) {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
    ...additional
  };
  if (isHttps) headers["Strict-Transport-Security"] = "max-age=31536000";
  return headers;
}

const server = http.createServer(async (req, res) => {
  const host = String(req.headers.host || "").split(":")[0].toLowerCase();
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0].trim().toLowerCase();
  const isHttps = forwardedProto === "https";

  // Force HTTPS for the official LadyGo hostnames.
  if (forwardedProto === "http" && HTTPS_HOSTS.has(host)) {
    res.writeHead(308, secureHeaders(false, {
      Location: "https://" + host + req.url,
      "Cache-Control": "no-store"
    }));
    return res.end();
  }

  const url = new URL(req.url, "http://" + (req.headers.host || "localhost"));

  if (url.pathname === "/healthz") {
    res.writeHead(200, secureHeaders(isHttps, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }));
    return res.end(JSON.stringify({ ok: true, service: "ladygo-website" }));
  }

  if (url.pathname === "/supabase" || url.pathname.startsWith("/supabase/")) {
    const headers = { ...req.headers, host: new URL(UPSTREAM).host };
    delete headers.origin;
    delete headers["accept-encoding"];

    try {
      const upstream = await fetch(
        UPSTREAM + url.pathname.slice(9) + url.search,
        {
          method: req.method,
          headers,
          body: ["GET", "HEAD"].includes(req.method) ? undefined : req,
          duplex: "half",
          redirect: "manual"
        }
      );
      res.writeHead(upstream.status, secureHeaders(isHttps, Object.fromEntries(upstream.headers)));
      if (!upstream.body || req.method === "HEAD") return res.end();
      return pipeline(Readable.fromWeb(upstream.body), res, () => {});
    } catch (error) {
      res.writeHead(502, secureHeaders(isHttps, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }));
      return res.end(JSON.stringify({
        message: "LadyGo API gateway could not reach Supabase",
        code: "LADYGO_GATEWAY_ERROR"
      }));
    }
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400, secureHeaders(isHttps));
    return res.end("Bad request");
  }

  const file = path.resolve(ROOT, "." + (pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, "index.html")) {
    res.writeHead(403, secureHeaders(isHttps));
    return res.end("Forbidden");
  }

  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404, secureHeaders(isHttps, {
        "Content-Type": "text/plain; charset=utf-8"
      }));
      return res.end("Not found");
    }

    res.writeHead(200, secureHeaders(isHttps, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": path.extname(file) === ".html" ? "no-cache" : "public, max-age=3600"
    }));
    if (req.method === "HEAD") return res.end();
    pipeline(fs.createReadStream(file), res, () => {});
  });
});

const port = Number(process.env.PORT || 8080);
server.listen(port, "0.0.0.0", () => console.log("LadyGo website listening on " + port));
