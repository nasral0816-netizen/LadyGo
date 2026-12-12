import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const REPO = "nasral0816-netizen/LadyGo";
const API = "https://api.github.com/repos/" + REPO + "/releases/latest";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Disposition, X-LadyGo-Version",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: cors });
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: cors });
  }

  try {
    const releaseResponse = await fetch(API, {
      headers: { "Accept": "application/vnd.github+json", "User-Agent": "LadyGo-APK-Download" },
      cache: "no-store",
    });
    if (!releaseResponse.ok) {
      return new Response("Не удалось получить последний релиз LadyGo", {
        status: 502,
        headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const release = await releaseResponse.json();
    if (release.draft || release.prerelease || !Array.isArray(release.assets)) {
      return new Response("Последний стабильный APK пока недоступен", {
        status: 503,
        headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const asset = release.assets.find((item: any) =>
      /^LadyGo\.\d+\.\d+\.\d+(?:\.\d+)?\.apk$/.test(item.name || "") &&
      item.state === "uploaded" &&
      typeof item.browser_download_url === "string"
    );
    if (!asset) {
      return new Response("В последнем стабильном релизе нет APK", {
        status: 404,
        headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const filename = asset.name;
    const baseHeaders = {
      ...cors,
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": 'attachment; filename="' + filename + '"',
      "Content-Length": String(asset.size),
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-LadyGo-Version": String(release.tag_name || ""),
    };

    if (req.method === "HEAD") {
      return new Response(null, { status: 200, headers: baseHeaders });
    }

    const requestHeaders = new Headers({ "User-Agent": "LadyGo-APK-Download" });
    const range = req.headers.get("Range");
    if (range) requestHeaders.set("Range", range);

    const fileResponse = await fetch(asset.browser_download_url, {
      method: "GET",
      headers: requestHeaders,
      redirect: "follow",
    });
    if (!fileResponse.ok && fileResponse.status !== 206) {
      return new Response("Не удалось получить APK из официального релиза", {
        status: 502,
        headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
      });
    }

    const headers = new Headers(baseHeaders);
    const contentRange = fileResponse.headers.get("Content-Range");
    if (contentRange) headers.set("Content-Range", contentRange);
    const contentLength = fileResponse.headers.get("Content-Length");
    if (contentLength) headers.set("Content-Length", contentLength);

    return new Response(fileResponse.body, {
      status: fileResponse.status,
      headers,
    });
  } catch (_error) {
    return new Response("Ошибка при подготовке загрузки LadyGo", {
      status: 502,
      headers: { ...cors, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
});