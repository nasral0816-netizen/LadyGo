const UPSTREAM = "https://itlzvcklnxznrtaqjttc.supabase.co";
const PREFIX = "/supabase";
const ALLOWED = /^\/(?:auth|rest|storage|functions|realtime)\/v1(?:\/|$)/;
const ALLOW_HEADERS = "authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, prefer, range, x-upsert, if-none-match, if-modified-since, cache-control, x-requested-with";
// Browser access is limited to the official LadyGo Pages origin. Native app
// requests without an Origin header continue to use Supabase JWT/RLS controls.
const ALLOWED_ORIGINS = new Set(["https://ladygo.pages.dev", "https://ladygo-kav.ru", "https://www.ladygo-kav.ru"]);
function cors(origin) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    "Access-Control-Expose-Headers": "content-range, content-length, content-disposition, etag, location, accept-ranges",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
addEventListener("fetch", event => event.respondWith(handle(event.request)));
async function handle(request) {
  const incoming = new URL(request.url);
  if (incoming.pathname === "/healthz") return new Response("ok", {headers: {"content-type":"text/plain","cache-control":"no-store"}});
  if (incoming.pathname === PREFIX || incoming.pathname === PREFIX + "/") return new Response("LadyGo API gateway");
  if (!incoming.pathname.startsWith(PREFIX + "/")) return new Response("Not found", {status:404});
  const path = incoming.pathname.slice(PREFIX.length);
  if (!ALLOWED.test(path)) return new Response("Not found", {status:404});
  const corsHeaders = cors(request.headers.get("origin"));
  const origin = request.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response("Origin not allowed", {status:403,headers:{"cache-control":"no-store","vary":"Origin"}});
  }
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:corsHeaders});
  if (!["GET","HEAD","POST","PUT","PATCH","DELETE"].includes(request.method)) return new Response("Method not allowed",{status:405,headers:corsHeaders});
  const upstreamUrl = UPSTREAM + path + incoming.search;
  try {
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      return await fetch(new Request(upstreamUrl, request));
    }
    const headers = new Headers(request.headers);
    for (const name of ["host","content-length","cf-connecting-ip","cf-ray","cf-visitor"]) headers.delete(name);
    const upstreamRequest = new Request(upstreamUrl, {
      method: request.method,
      headers,
      body: ["GET","HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual"
    });
    const upstream = await fetch(upstreamRequest);
    const responseHeaders = new Headers(upstream.headers);
    for (const [key,value] of Object.entries(corsHeaders)) responseHeaders.set(key,value);
    responseHeaders.set("cache-control","no-store");
    responseHeaders.set("x-content-type-options","nosniff");
    responseHeaders.set("referrer-policy","no-referrer");
    responseHeaders.set("x-frame-options","DENY");
    responseHeaders.set("strict-transport-security","max-age=31536000");
    const location = responseHeaders.get("location");
    if (location) {
      try {
        const parsed = new URL(location);
        if (parsed.origin === UPSTREAM) responseHeaders.set("location",incoming.origin+PREFIX+parsed.pathname+parsed.search+parsed.hash);
      } catch {}
    }
    return new Response(upstream.body,{status:upstream.status,statusText:upstream.statusText,headers:responseHeaders});
  } catch (error) {
    return new Response(JSON.stringify({message:"LadyGo API upstream connection failed",code:"LADYGO_UPSTREAM_UNAVAILABLE"}),{
      status:502,headers:{...corsHeaders,"content-type":"application/json; charset=utf-8","cache-control":"no-store"}
    });
  }
}