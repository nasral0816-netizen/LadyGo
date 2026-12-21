const UPSTREAM = "https://itlzvcklnxznrtaqjttc.supabase.co";
const PREFIX = "/supabase";
const ALLOWED_ORIGINS = new Set(["https://ladygo.pages.dev"]);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" &&
      url.hostname.endsWith(".ladygo.pages.dev") &&
      /^[a-z0-9-]+$/.test(url.hostname.slice(0, -".ladygo.pages.dev".length));
  } catch {
    return false;
  }
}

function corsHeaders(origin) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info, x-supabase-api-version, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-supabase-client-name, x-supabase-client-version, accept, accept-profile, content-profile, prefer, range, x-upsert, if-none-match, if-modified-since, cache-control, x-requested-with",
    "Access-Control-Expose-Headers": "content-range, content-length, content-disposition, etag, location, accept-ranges",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin, Access-Control-Request-Headers"
  });
  if (origin && isAllowedOrigin(origin)) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}

function jsonError(message, status, headers) {
  return new Response(JSON.stringify({ message, code: "LADYGO_PAGES_GATEWAY_ERROR" }), {
    status,
    headers: { ...Object.fromEntries(headers), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export default {
  async fetch(request, env) {
    const incoming = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = corsHeaders(origin);

    if (incoming.pathname === PREFIX + "/healthz") {\n      return new Response(JSON.stringify({ ok: true, service: "ladygo-pages-gateway" }), { headers: { ...Object.fromEntries(headers), "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });\n    }\n\n    if (incoming.pathname === PREFIX || incoming.pathname === PREFIX + "/") {
      return new Response("LadyGo API gateway", { headers: { "cache-control": "no-store" } });
    }

    if (!incoming.pathname.startsWith(PREFIX + "/")) {
      return env.ASSETS.fetch(request);
    }

    if (!isAllowedOrigin(origin)) {
      return jsonError("Origin is not allowed by LadyGo API gateway", 403, headers);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (!["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
      return jsonError("Method not allowed", 405, headers);
    }

    const upstreamUrl = UPSTREAM + incoming.pathname.slice(PREFIX.length) + incoming.search;
    try {
      const upstreamRequest = new Request(upstreamUrl, request);
      const upstream = await fetch(upstreamRequest);
      const responseHeaders = new Headers(upstream.headers);
      for (const [name, value] of headers) responseHeaders.set(name, value);
      responseHeaders.set("Cache-Control", "no-store");
      responseHeaders.set("X-Content-Type-Options", "nosniff");
      responseHeaders.set("X-LadyGo-API-Gateway", "pages");

      const location = responseHeaders.get("Location");
      if (location) {
        try {
          const redirect = new URL(location);
          if (redirect.origin === UPSTREAM) {
            responseHeaders.set("Location", incoming.origin + PREFIX + redirect.pathname + redirect.search + redirect.hash);
          }
        } catch {}
      }

      return new Response(upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders
      });
    } catch {
      return jsonError("LadyGo API gateway could not reach Supabase", 502, headers);
    }
  }
};
