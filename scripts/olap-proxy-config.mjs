// Kelompok 02 - generate the Vercel proxy config that forwards /olap and
// /olap/* to the native JPivot origin (Tomcat on the LXC, over HTTPS).
//
// The origin is NEVER hardcoded: it comes from KEL02_OLAP_ORIGIN
// (https://host[:port], no path). The snapshot page stays as the fallback for
// every other /olap path until the proxy is enabled - the proxy file is only
// applied after the origin answered and was verified.
//
// Usage:
//   KEL02_OLAP_ORIGIN=https://olap.example.org \
//     node scripts/olap-proxy-config.mjs            # print the proxy block
//   KEL02_OLAP_ORIGIN=https://olap.example.org \
//     node scripts/olap-proxy-config.mjs --check    # also probe the origin
//   node scripts/olap-proxy-config.mjs --apply      # write vercel.json proxy
//   node scripts/olap-proxy-config.mjs --remove     # back to the snapshot
//
// --apply refuses to enable the proxy when the origin is unreachable or does
// not behave like JPivot, so Vercel never claims a native OLAP that is not
// really there.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "vercel-site");
const configPath = resolve(root, "vercel.json");

// Paths that belong to the native JPivot app on Tomcat.
const OLAP_SOURCES = ["/olap", "/olap/", "/olap/:path*"];

export function parseOrigin(raw) {
  if (!raw) throw new Error("KEL02_OLAP_ORIGIN belum di-set (contoh: https://olap.example.org)");
  const url = new URL(raw);
  if (url.protocol !== "https:") throw new Error(`Origin harus HTTPS, bukan ${url.protocol}`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error("Origin tidak boleh berisi path/query.");
  const host = url.hostname;
  const local = host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local");
  if (local) throw new Error(`Origin production tidak boleh localhost/local: ${host}`);
  return url.origin;
}

// Proxy rewrites for the native app. `destination` keeps the full path so
// JSP, CSS/JS, images, POST (toolbar), session cookies, chart, drill-through
// and XLS/PDF export all reach the same Tomcat webapp.
export function proxyRewrites(origin) {
  return OLAP_SOURCES.map((source) => ({ source, destination: `${origin}${source.replace("/:path*", "/:path*")}` }));
}

export function isProxyEnabled(config) {
  return (config.rewrites || []).some((r) => /^https:\/\//.test(r.destination || "") && r.source.startsWith("/olap"));
}

// JPivot renders inline scripts/styles and its chart/export helpers load from
// the same origin. The site-wide CSP (`script-src 'self'`, no inline) would
// block it, so /olap gets its own, still-restrictive policy. Same header key:
// Vercel applies the most specific matching source.
const OLAP_CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "font-src 'self' data:",
  "frame-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

function olapHeaders() {
  return {
    source: "/olap/(.*)",
    headers: [
      { key: "Content-Security-Policy", value: OLAP_CSP },
      // The JPivot session cookie must stay host-only for the proxy host.
      { key: "Cache-Control", value: "no-store" },
    ],
  };
}

export function enableProxy(config, origin) {
  const others = (config.rewrites || []).filter((r) => !r.source.startsWith("/olap"));
  const headers = (config.headers || []).filter((h) => !String(h.source).startsWith("/olap"));
  // Proxy rules first: they must win over the local snapshot rewrites.
  return { ...config, rewrites: [...proxyRewrites(origin), ...others], headers: [olapHeaders(), ...headers] };
}

export function disableProxy(config) {
  const others = (config.rewrites || []).filter((r) => !(r.source.startsWith("/olap") && /^https:\/\//.test(r.destination || "")));
  const headers = (config.headers || []).filter((h) => !String(h.source).startsWith("/olap"));
  const snapshot = [
    { source: "/olap", destination: "/olap/index.html" },
    { source: "/olap/", destination: "/olap/index.html" },
  ];
  const hasSnapshot = others.some((r) => r.source === "/olap" && r.destination === "/olap/index.html");
  return { ...config, rewrites: hasSnapshot ? others : [...snapshot, ...others], headers };
}

// Probe the origin like a browser would: the JPivot entry point must answer
// and really be JPivot/Mondrian (FORM login is fine). The LXC origin can be
// briefly unavailable, so each probe is retried before it counts as failed.
export async function probeOrigin(origin, attempts = 4) {
  const path = "/olap/view.jsp?query=mondrian";
  let last = { path, status: 0, jpivot: false };
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(`${origin}${path}`, { redirect: "manual", method: "GET" });
      const body = await res.text();
      const jpivot = /jp:chart|jp:table|jp:form|JPivot|Mondrian|j_username/i.test(body);
      last = { path, status: res.status, jpivot };
      if (res.status === 200 && jpivot) return [last];
    } catch {
      last = { path, status: 0, jpivot: false };
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 3000));
  }
  return [last];
}

if (import.meta.main) {
  const arg = process.argv[2] || "";
  const origin = process.env.KEL02_OLAP_ORIGIN ? parseOrigin(process.env.KEL02_OLAP_ORIGIN) : "";
  const config = JSON.parse(await readFile(configPath, "utf8"));
  if (!arg) {
    if (!origin) throw new Error("KEL02_OLAP_ORIGIN wajib untuk mencetak blok proxy.");
    console.log(JSON.stringify(proxyRewrites(origin), null, 2));
  } else if (arg === "--check") {
    const results = await probeOrigin(origin);
    for (const r of results) console.log(`${r.status === 200 && r.jpivot ? "OK  " : "FAIL"} ${origin}${r.path} -> HTTP ${r.status}${r.jpivot ? " (JPivot)" : " (bukan JPivot)"}`);
    if (!results.every((r) => r.status === 200 && r.jpivot)) process.exit(1);
  } else if (arg === "--apply") {
    const results = await probeOrigin(origin);
    if (!results.every((r) => r.status === 200 && r.jpivot)) {
      console.error("Origin belum siap/terverifikasi: proxy TIDAK diaktifkan (snapshot tetap).");
      for (const r of results) console.error(`  ${origin}${r.path} -> HTTP ${r.status}${r.jpivot ? " JPivot" : ""}`);
      process.exit(1);
    }
    const next = enableProxy(config, origin);
    await writeFile(configPath, JSON.stringify(next, null, 2) + "\n");
    console.log(`Proxy /olap dan /olap/* -> ${origin} diaktifkan di vercel.json`);
    console.log(JSON.stringify(next.rewrites.slice(0, 3), null, 2));
  } else if (arg === "--remove") {
    await writeFile(configPath, JSON.stringify(disableProxy(config), null, 2) + "\n");
    console.log("Proxy dihapus: /olap kembali ke workbench snapshot anonim.");
  } else {
    console.error("Opsi: (kosong) | --check | --apply | --remove");
    process.exit(2);
  }
}
