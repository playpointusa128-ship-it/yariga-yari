// Authorized HLS relay for browser-incompatible third-party origins.
// Configure HLS_PROXY_HOSTS in Netlify environment variables (comma-separated hostnames).
// This is not DRM circumvention: upstream authorization and access rules remain in force.
const DEFAULT_HOSTS = ["edge01.cdn.omxx.net"];
function allowedHosts(): Set<string> {
  const configured = (Deno.env.get("HLS_PROXY_HOSTS") || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  return new Set([...DEFAULT_HOSTS, ...configured]);
}
function proxyUrl(target: URL, requestUrl: URL): string {
  const u = new URL(requestUrl.pathname, requestUrl.origin);
  u.search = "";
  u.searchParams.set("url", target.toString());
  return u.toString();
}
function rewriteManifest(body: string, base: URL, requestUrl: URL): string {
  const rewrite = (raw: string) => {
    const value = raw.trim();
    if (!value || value.startsWith("#")) return raw;
    try { return proxyUrl(new URL(value, base), requestUrl); } catch { return raw; }
  };
  return body.split(/\r?\n/).map(line => {
    if (!line.trim()) return line;
    if (line.trim().startsWith("#")) {
      return line.replace(/URI="([^"]+)"/g, (_m, uri) => `URI="${rewrite(uri)}"`);
    }
    return rewrite(line);
  }).join("\n");
}
export default async (request: Request): Promise<Response> => {
  const incoming = new URL(request.url);
  const raw = incoming.searchParams.get("url");
  if (!raw || !["GET", "HEAD"].includes(request.method)) return new Response("Missing url or unsupported method", { status: 400 });
  let target: URL;
  try { target = new URL(raw); } catch { return new Response("Invalid URL", { status: 400 }); }
  if (!["http:", "https:"].includes(target.protocol) || !allowedHosts().has(target.hostname.toLowerCase())) {
    return new Response("Upstream host is not allowlisted. Configure HLS_PROXY_HOSTS in Netlify.", { status: 403 });
  }
  const headers = new Headers();
  for (const name of ["range", "if-range", "if-none-match", "if-modified-since"]) {
    const value = request.headers.get(name); if (value) headers.set(name, value);
  }
  let upstream: Response | null = null;
  let finalUrl = target;
  try {
    // Follow redirects manually and validate every hop before making the next request.
    for (let hop = 0; hop < 6; hop++) {
      if (!["http:", "https:"].includes(finalUrl.protocol) || !allowedHosts().has(finalUrl.hostname.toLowerCase()))
        return new Response("Redirect host is not allowlisted", { status: 403 });
      upstream = await fetch(finalUrl, { method: request.method, headers, redirect: "manual" });
      if (![301, 302, 303, 307, 308].includes(upstream.status)) break;
      const location = upstream.headers.get("location");
      if (!location) break;
      finalUrl = new URL(location, finalUrl);
      if (hop === 5) return new Response("Too many upstream redirects", { status: 502 });
    }
  } catch { return new Response("Upstream fetch failed", { status: 502 }); }
  if (!upstream) return new Response("Upstream fetch failed", { status: 502 });
  const outHeaders = new Headers(upstream.headers);
  outHeaders.delete("access-control-allow-origin");
  outHeaders.set("Access-Control-Allow-Origin", incoming.origin);
  outHeaders.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  outHeaders.set("Access-Control-Allow-Headers", "Range, If-Range");
  outHeaders.set("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
  outHeaders.set("Cache-Control", "no-store");
  outHeaders.delete("content-security-policy");
  const type = (upstream.headers.get("content-type") || "").toLowerCase();
  const isManifest = /mpegurl|m3u8/i.test(type) || /\.m3u8(?:$|\?)/i.test(finalUrl.pathname + finalUrl.search);
  if (isManifest && request.method !== "HEAD" && upstream.ok) {
    const text = await upstream.text();
    const rewritten = rewriteManifest(text, finalUrl, incoming);
    outHeaders.set("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8");
    outHeaders.delete("Content-Length");
    outHeaders.delete("Content-Encoding");
    return new Response(rewritten, { status: upstream.status, headers: outHeaders });
  }
  // Stream media segments without buffering the full file in the edge runtime.
  return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: outHeaders });
};
