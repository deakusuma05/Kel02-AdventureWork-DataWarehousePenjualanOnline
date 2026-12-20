// Contract check: every element id the OLAP workbench looks up must exist in
// the shipped OLAP page (ids it creates at runtime are ignored).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const js = readFileSync(resolve(root, "vercel-site/assets/k02-olap-workbench.js"), "utf8");
const html = readFileSync(resolve(root, "vercel-site/olap/index.html"), "utf8");

const ids = new Set();
for (const m of js.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) ids.add(m[1]);
for (const m of js.matchAll(/(?:^|[^.\w])\$\(\s*['"]([a-zA-Z][\w-]*)['"]\s*\)/g)) ids.add(m[1]);

const created = new Set();
for (const m of js.matchAll(/\.id\s*=\s*['"]([^'"]+)['"]/g)) created.add(m[1]);

let missing = 0;
for (const id of [...ids].sort()) {
  if (html.includes(`id="${id}"`)) continue;
  if (created.has(id)) continue;
  console.log(`MISS #${id}`);
  missing++;
}
console.log(`checked ${ids.size} ids, missing ${missing}`);
process.exit(missing ? 1 : 0);
