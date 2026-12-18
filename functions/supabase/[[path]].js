const UPSTREAM="https://itlzvcklnxznrtaqjttc.supabase.co";
const PREFIX="/supabase";
const ALLOWED=/^\/(?:auth|rest|storage|functions|realtime)\/v1(?:\/|$)/;
const ALLOW_HEADERS="authorization, apikey, content-type, x-client-info, x-supabase-api-version, accept-profile, content-profile, prefer, range, x-upsert, if-none-match, if-modified-since, cache-control, x-requested-with";
function cors(origin){return {"Access-Control-Allow-Origin":origin||"*","Access-Control-Allow-Methods":"GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS","Access-Control-Allow-Headers":ALLOW_HEADERS,"Access-Control-Expose-Headers":"content-range, content-length, content-disposition, etag, location, accept-ranges","Access-Control-Max-Age":"86400","Vary":"Origin"};}
export async function onRequest({request}){
 const incoming=new URL(request.url),path=incoming.pathname.slice(PREFIX.length),corsHeaders=cors(request.headers.get("origin"));
 if(path==="/healthz"){
  try{const probe=await fetch(UPSTREAM+"/auth/v1/health",{headers:{Accept:"application/json"},signal:AbortSignal.timeout(8000)});
   return Response.json({gateway:"ok",upstream:probe.ok?"ok":"degraded",upstreamStatus:probe.status,timestamp:new Date().toISOString()},{status:probe.ok?200:503,headers:{...corsHeaders,"Cache-Control":"no-store"}});
  }catch{return Response.json({gateway:"ok",upstream:"unavailable"},{status:503,headers:{...corsHeaders,"Cache-Control":"no-store"}});}
 }
 if(!ALLOWED.test(path))return new Response("Not found",{status:404,headers:corsHeaders});
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:corsHeaders});
 if(!["GET","HEAD","POST","PUT","PATCH","DELETE"].includes(request.method))return new Response("Method not allowed",{status:405,headers:corsHeaders});
 try{
  const upstreamUrl=UPSTREAM+path+incoming.search;
  if(request.headers.get("Upgrade")?.toLowerCase()==="websocket")return await fetch(new Request(upstreamUrl,request));
  const headers=new Headers(request.headers);
  for(const name of ["host","content-length","cf-connecting-ip","cf-ray","cf-visitor"])headers.delete(name);
  const upstream=await fetch(new Request(upstreamUrl,{method:request.method,headers,body:["GET","HEAD"].includes(request.method)?undefined:request.body,redirect:"manual"}));
  const responseHeaders=new Headers(upstream.headers);
  for(const [key,value] of Object.entries(corsHeaders))responseHeaders.set(key,value);
  responseHeaders.set("Cache-Control","no-store");
  const location=responseHeaders.get("location");
  if(location){try{const parsed=new URL(location);if(parsed.origin===UPSTREAM)responseHeaders.set("location",incoming.origin+PREFIX+parsed.pathname+parsed.search+parsed.hash);}catch{}}
  return new Response(upstream.body,{status:upstream.status,statusText:upstream.statusText,headers:responseHeaders});
 }catch{return Response.json({message:"LadyGo API upstream connection failed",code:"LADYGO_UPSTREAM_UNAVAILABLE"},{status:502,headers:{...corsHeaders,"Cache-Control":"no-store"}});}
}