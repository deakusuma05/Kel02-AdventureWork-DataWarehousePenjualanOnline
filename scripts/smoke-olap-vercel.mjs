// Kelompok 02 - headless browser smoke test of the Vercel OLAP page.
// Usage: node scripts/smoke-olap-vercel.mjs <base-url> <screenshot.png>
// Uses the installed Edge/Chrome over the DevTools protocol (no extra package).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = process.argv[2] || "http://127.0.0.1:4321";
const shot = process.argv[3] || "olap-smoke.png";
const viewport = process.argv[4] || "1440,1200";
const url = `${base}/olap/view.jsp?query=mondrian`;
const candidates = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
];
const browser = candidates.find(existsSync);
if (!browser) { console.error("No Edge/Chrome found"); process.exit(2); }

const port = 9333;
const profile = mkdtempSync(join(tmpdir(), "kel02-smoke-"));
const child = spawn(browser, [
  "--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  "--no-first-run", "--no-default-browser-check", "--disable-gpu", `--window-size=${viewport}`, "about:blank",
], { stdio: "ignore" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targets() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json`); if (r.ok) return r.json(); } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error("DevTools endpoint did not start");
}

let ws, id = 0;
const pending = new Map();
const events = [];
function send(method, params = {}) {
  const msgId = ++id;
  ws.send(JSON.stringify({ id: msgId, method, params }));
  return new Promise((resolve, reject) => pending.set(msgId, { resolve, reject }));
}
function waitEvent(name, timeout = 15000) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    const timer = setInterval(() => {
      const i = events.findIndex((e) => e.method === name);
      if (i >= 0) { clearInterval(timer); resolve(events.splice(i, 1)[0]); }
      else if (Date.now() - t0 > timeout) { clearInterval(timer); reject(new Error(`timeout waiting ${name}`)); }
    }, 100);
  });
}

try {
  const list = await targets();
  const page = list.find((t) => t.type === "page");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id).resolve(msg); pending.delete(msg.id); }
    else if (msg.method) events.push(msg);
  });

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Network.enable");
  const [vw, vh] = viewport.split(",").map(Number);
  await send("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: vw < 600 });
  const failed = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.method === "Network.responseReceived" && msg.params.response.status >= 400) {
      failed.push(`${msg.params.response.status} ${msg.params.response.url}`);
    }
    if (msg.method === "Runtime.exceptionThrown") {
      failed.push(`JS exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description || ""}`);
    }
    if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") {
      failed.push(`console error: ${msg.params.entry.text}`);
    }
  });

  const loaded = waitEvent("Page.loadEventFired");
  await send("Page.navigate", { url });
  await loaded;
  await sleep(2500); // let the workbench render from the snapshot

  const probe = await send("Runtime.evaluate", {
    expression: `(() => {
      const rows = document.querySelectorAll('#wb-pivot-body tr').length;
      const headCells = document.querySelectorAll('#wb-pivot-head th').length;
      const slicer = (document.getElementById('wb-slicer-bar')?.textContent || '').trim();
      const buttons = document.querySelectorAll('.jpivot-toolbar-card .jp-btn').length;
      const topbar = !!document.querySelector('.topbar .editorial-brand');
      const steps = [...document.querySelectorAll('.topbar .top-nav-link')].map(a => a.textContent.trim());
      const active = document.querySelector('.topbar .top-nav-link.active')?.textContent.trim() || '';
      const note = (document.getElementById('wb-backend-note')?.textContent || '').trim();
      const cells = [...document.querySelectorAll('#wb-pivot-body td.numeric')].map(td => td.textContent.trim());
      const numeric = cells.filter(c => /[0-9]/.test(c)).length;
      return JSON.stringify({ rows, headCells, numericCells: numeric, slicer, buttons, topbar, steps, active, note });
    })()`,
    returnByValue: true,
  });
  const result = JSON.parse(probe.result.result.value);
  console.log(JSON.stringify(result, null, 2));

  const shotData = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(shot, Buffer.from(shotData.result.data, "base64"));

  const problems = [];
  if (result.rows < 3) problems.push(`pivot rows too few: ${result.rows}`);
  if (result.numericCells < 10) problems.push(`numeric measure cells too few: ${result.numericCells}`);
  if (result.buttons !== 17) problems.push(`toolbar buttons != 17: ${result.buttons}`);
  if (!result.topbar) problems.push("shared topbar missing");
  if (result.active !== "4OLAP View") problems.push(`active nav not OLAP: ${result.active}`);
  if (!/snapshot/i.test(result.note)) problems.push("snapshot note missing");
  if (!/native JPivot/i.test(result.note)) problems.push("native JPivot availability note missing");
  problems.push(...failed);
  if (problems.length) { console.error("PROBLEMS:\n" + problems.join("\n")); process.exit(1); }
  console.log(`OK screenshot: ${shot}`);
} finally {
  try { ws?.close(); } catch { /* ignore */ }
  child.kill();
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Windows may keep handles */ }
}
