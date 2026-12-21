// Cloudflare Worker: serves the existing static site and an allowlisted HLS relay.
const DEFAULT_HOSTS = ["edge01.cdn.omxx.net"];
function allowedHosts(env) {
  const configured = String(env.HLS_PROXY_HOSTS || "").split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  return new Set([...DEFAULT_HOSTS, ...configured]);
}
function proxyUrl(target, requestUrl) {
  const u = new URL("/api/hls-proxy", requestUrl.origin);
  u.searchParams.set("url", target.toString());
  return u.toString();
}
function rewriteManifest(body, base, requestUrl) {
  const rewrite = raw => {
    const value = raw.trim();
    if (!value || value.startsWith("#")) return raw;
    try { return proxyUrl(new URL(value, base), requestUrl); } catch { return raw; }
  };
  return body.split(/\r?\n/).map(line => {
    if (!line.trim()) return line;
    if (line.trim().startsWith("#")) return line.replace(/URI="([^"]+)"/g, (_m, uri) => `URI="${rewrite(uri)}"`);
    return rewrite(line);
  }).join("\n");
}
async function handleProxy(request, env) {
  const incoming = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, {status:204, headers:{"Access-Control-Allow-Origin":incoming.origin,"Access-Control-Allow-Methods":"GET, HEAD, OPTIONS","Access-Control-Allow-Headers":"Range, If-Range"}});
  const raw = incoming.searchParams.get("url");
  if (!raw || !["GET", "HEAD"].includes(request.method)) return new Response("Missing url or unsupported method", {status:400});
  let target;
  try { target = new URL(raw); } catch { return new Response("Invalid URL", {status:400}); }
  const hosts = allowedHosts(env);
  if (!["http:","https:"].includes(target.protocol) || !hosts.has(target.hostname.toLowerCase())) return new Response("Upstream host is not allowlisted. Configure HLS_PROXY_HOSTS.", {status:403});
  const headers = new Headers();
  for (const name of ["range","if-range","if-none-match","if-modified-since"]) { const v=request.headers.get(name); if(v) headers.set(name,v); }
  let upstream=null, finalUrl=target;
  try {
    for(let hop=0;hop<6;hop++) {
      if (!["http:","https:"].includes(finalUrl.protocol) || !hosts.has(finalUrl.hostname.toLowerCase())) return new Response("Redirect host is not allowlisted",{status:403});
      upstream=await fetch(finalUrl,{method:request.method,headers,redirect:"manual"});
      if(![301,302,303,307,308].includes(upstream.status)) break;
      const location=upstream.headers.get("location"); if(!location) break;
      finalUrl=new URL(location,finalUrl);
      if(hop===5) return new Response("Too many upstream redirects",{status:502});
    }
  } catch { return new Response("Upstream fetch failed",{status:502}); }
  if(!upstream) return new Response("Upstream fetch failed",{status:502});
  const outHeaders=new Headers(upstream.headers);
  outHeaders.delete("access-control-allow-origin");
  outHeaders.set("Access-Control-Allow-Origin",incoming.origin);
  outHeaders.set("Access-Control-Allow-Methods","GET, HEAD, OPTIONS");
  outHeaders.set("Access-Control-Allow-Headers","Range, If-Range");
  outHeaders.set("Access-Control-Expose-Headers","Content-Length, Content-Range, Accept-Ranges");
  outHeaders.set("Cache-Control","no-store");
  outHeaders.delete("content-security-policy");
  const type=(upstream.headers.get("content-type")||"").toLowerCase();
  const isManifest=/mpegurl|m3u8/i.test(type)||/\.m3u8(?:$|\?)/i.test(finalUrl.pathname+finalUrl.search);
  if(isManifest && request.method!=="HEAD" && upstream.ok) {
    const rewritten=rewriteManifest(await upstream.text(),finalUrl,incoming);
    outHeaders.set("Content-Type","application/vnd.apple.mpegurl; charset=utf-8");
    outHeaders.delete("Content-Length"); outHeaders.delete("Content-Encoding");
    return new Response(rewritten,{status:upstream.status,headers:outHeaders});
  }
  return new Response(request.method==="HEAD"?null:upstream.body,{status:upstream.status,headers:outHeaders});
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/hls-proxy") return handleProxy(request, env);

    // Match routes must serve the watch page, not a missing static file.
    if (url.pathname.startsWith("/m/")) {
      url.pathname = "/watch.html";
      return env.ASSETS.fetch(new Request(url.toString(), request));
    }
    if (url.pathname.startsWith("/p/")) {
      url.pathname = "/player.html";
      return env.ASSETS.fetch(new Request(url.toString(), request));
    }

    return env.ASSETS.fetch(request);
  }
};
