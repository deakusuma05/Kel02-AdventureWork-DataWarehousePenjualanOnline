// Kelompok 02 - local test server for vercel-site (approximates vercel.json).
// Read-only: serves the files exactly as Vercel would, including the rewrites,
// so the OLAP page can be checked before a production deployment.
// Usage: node scripts/serve-vercel-site.mjs [port]
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..", "vercel-site");
const port = Number(process.argv[2] || 4321);
const config = JSON.parse(await readFile(join(root, "vercel.json"), "utf8"));
const rewrites = config.rewrites || [];

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
};

async function resolvePath(pathname) {
  const clean = decodeURIComponent(pathname.split("?")[0]);
  for (const r of rewrites) {
    const src = r.source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`^${src}$`).test(clean)) return r.destination;
  }
  return clean;
}

const server = createServer(async (req, res) => {
  try {
    let target = await resolvePath(req.url || "/");
    if (target.endsWith("/")) target += "index.html";
    let file = normalize(join(root, target));
    if (!file.startsWith(root)) { res.writeHead(403).end("forbidden"); return; }
    try { if ((await stat(file)).isDirectory()) file = join(file, "index.html"); } catch { /* 404 below */ }
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("not found");
  }
});
server.listen(port, "127.0.0.1", () => console.log(`vercel-site test server: http://127.0.0.1:${port}/`));
