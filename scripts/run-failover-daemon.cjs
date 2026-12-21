'use strict';
/**
 * Kelompok 02 — Unified Laptop Failover Supervisor Daemon
 * Supervises all 4 local runtime services in a single persistent process tree:
 *   1. MySQL 8.4 / MariaDB (:3306)
 *   2. Apache Tomcat 9 Mondrian + JPivot Native 17-Toolbar (:8080)
 *   3. Unified Gateway (:8099) + PHP Read-Only API (:8098)
 *   4. Non-Cloudflare OpenSSH Reverse HTTPS Tunnel (localhost.run -> :8099)
 *
 * Writes verified public HTTPS origin to:
 *   - C:\Kel02Local\logs\active-tunnel.json
 *   - vercel-site/olap/failover-origin.json
 *   - deployment/failover-origin.json
 */
const { spawn } = require('child_process');
const net = require('net');
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '..');
const LOG_DIR = 'C:\\Kel02Local\\logs';
const STATE_FILE = path.join(LOG_DIR, 'active-tunnel.json');
fs.mkdirSync(LOG_DIR, { recursive: true });

const children = [];
let shuttingDown = false;

function checkPort(port, host = '127.0.0.1', timeoutMs = 1000) {
  return new Promise((resolve) => {
    const sock = new net.Socket();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    sock.connect(port, host);
  });
}

function httpGet(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ensureMysql() {
  if (await checkPort(3306)) {
    console.log('[supervisor] MySQL already listening on 127.0.0.1:3306');
    return;
  }
  const mysqld = 'C:\\laragon\\bin\\mysql\\mysql-8.4.3-winx64\\bin\\mysqld.exe';
  const myIni = 'C:\\laragon\\bin\\mysql\\mysql-8.4.3-winx64\\my.ini';
  const xamppMysqld = 'C:\\xampp\\mysql\\bin\\mysqld.exe';
  const bin = fs.existsSync(mysqld) ? mysqld : fs.existsSync(xamppMysqld) ? xamppMysqld : null;
  if (!bin) throw new Error('MySQL not listening on 3306 and mysqld.exe not found in Laragon/XAMPP.');
  const args = bin === mysqld && fs.existsSync(myIni) ? [`--defaults-file=${myIni}`] : [];
  console.log('[supervisor] Starting MySQL (:3306)...');
  const p = spawn(bin, args, { cwd: path.dirname(bin), stdio: ['ignore', 'ignore', 'ignore'] });
  children.push(p);
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    if (await checkPort(3306)) {
      console.log('[supervisor] MySQL READY on 127.0.0.1:3306');
      return;
    }
  }
  throw new Error('MySQL failed to listen on 3306 within 15s.');
}

async function ensureTomcat() {
  if (await checkPort(8080)) {
    console.log('[supervisor] Tomcat 9 already listening on 127.0.0.1:8080');
    return;
  }
  const tc = 'C:\\Kel02Local\\tomcat9';
  const javaExe = 'C:\\Program Files\\Java\\jdk-11.0.32\\bin\\java.exe';
  const dbPwFile = 'C:\\Kel02Local\\private\\db-password.txt';
  if (!fs.existsSync(tc) || !fs.existsSync(javaExe)) {
    throw new Error('Tomcat 9 not listening on 8080 and C:\\Kel02Local\\tomcat9 or JDK 11 not found.');
  }
  console.log('[supervisor] Starting Tomcat 9 (:8080)...');
  const env = {
    ...process.env,
    CATALINA_HOME: tc,
    CATALINA_BASE: tc,
    JAVA_HOME: 'C:\\Program Files\\Java\\jdk-11.0.32',
    KEL02_DB_USER: 'kel02_local_olap_ro',
    KEL02_DB_HOST: '127.0.0.1',
    KEL02_DB_PORT: '3306',
    KEL02_DB_NAME: 'adventureworks_dw_haura_bersih',
    KEL02_DB_PASSWORD_FILE: dbPwFile
  };
  const args = [
    '-Xms128m', '-Xmx512m', '-Dfile.encoding=UTF-8', '-Djava.security.egd=file:/dev/urandom',
    `-Dcatalina.home=${tc}`, `-Dcatalina.base=${tc}`, `-Djava.io.tmpdir=${tc}\\temp`,
    `-Djava.util.logging.config.file=${tc}\\conf\\logging.properties`,
    '-Djava.util.logging.manager=org.apache.juli.ClassLoaderLogManager',
    '-Djdk.tls.ephemeralDHKeySize=2048',
    '-classpath', `${tc}\\bin\\bootstrap.jar;${tc}\\bin\\tomcat-juli.jar`,
    'org.apache.catalina.startup.Bootstrap', 'start'
  ];
  const outFd = fs.openSync(path.join(LOG_DIR, 'tomcat-supervisor.log'), 'a');
  const p = spawn(javaExe, args, { cwd: tc, env, stdio: ['ignore', outFd, outFd] });
  children.push(p);
  for (let i = 0; i < 45; i++) {
    await sleep(1000);
    if (await checkPort(8080)) {
      try {
        const r = await httpGet('http://127.0.0.1:8080/olap/view.jsp?query=mondrian', 20000);
        if (r.status === 200) {
          console.log('[supervisor] Tomcat 9 OLAP READY on 127.0.0.1:8080 (HTTP 200)');
          return;
        }
      } catch {}
    }
  }
  throw new Error('Tomcat 9 failed readiness check on 127.0.0.1:8080.');
}

async function ensureGateway() {
  if (await checkPort(8099)) {
    try {
      const r = await httpGet('http://127.0.0.1:8099/olap/view.jsp?query=mondrian', 10000);
      if (r.status === 200) {
        console.log('[supervisor] Gateway already READY on 127.0.0.1:8099');
        return;
      }
    } catch {}
  }
  console.log('[supervisor] Starting Unified Failover Gateway (:8099) + PHP (:8098)...');
  const env = {
    ...process.env,
    KEL02_APP_ROOT: path.join(REPO_ROOT, 'deployment', 'app'),
    KEL02_GATEWAY_PORT: '8099',
    KEL02_PHP_PORT: '8098',
    KEL02_TOMCAT_PORT: '8080'
  };
  const p = spawn(process.execPath, [path.join(__dirname, 'local-failover-gateway.cjs'), '--with-php'], {
    cwd: REPO_ROOT,
    env,
    stdio: ['ignore', 'inherit', 'inherit']
  });
  children.push(p);
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    try {
      const r = await httpGet('http://127.0.0.1:8099/olap/view.jsp?query=mondrian', 10000);
      if (r.status === 200) {
        console.log('[supervisor] Unified Gateway READY on http://127.0.0.1:8099');
        return;
      }
    } catch {}
  }
  throw new Error('Gateway failed readiness check on 127.0.0.1:8099.');
}

function writeFailoverFiles(origin, provider) {
  const payload = JSON.stringify(
    {
      origin,
      provider,
      updated_at: new Date().toISOString(),
      note: 'Active laptop Tomcat 9 failover origin when campus LXC (kel02-dwo.islab.web.id) is offline'
    },
    null,
    2
  ) + '\n';
  fs.writeFileSync(path.join(REPO_ROOT, 'vercel-site', 'olap', 'failover-origin.json'), payload, 'utf8');
}

let syncingVercel = false;
let pendingOriginSync = false;

function syncVercelProd(origin) {
  if (process.argv.includes('--no-vercel-sync')) return;
  if (syncingVercel) {
    pendingOriginSync = true;
    return;
  }
  syncingVercel = true;
  const vercelDir = path.join(REPO_ROOT, 'vercel-site');
  const cmd = process.platform === 'win32' ? 'cmd.exe' : 'vercel';
  const cmdArgs = process.platform === 'win32'
    ? ['/c', 'vercel', 'deploy', '--prod', '--yes']
    : ['deploy', '--prod', '--yes'];

  console.log(`[supervisor] Auto-syncing new failover origin (${origin}) to Vercel Production...`);
  const vp = spawn(cmd, cmdArgs, { cwd: vercelDir, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  vp.stdout.on('data', (c) => { out += c.toString('utf8'); });
  vp.stderr.on('data', (c) => { out += c.toString('utf8'); });
  vp.on('exit', (code) => {
    syncingVercel = false;
    if (code === 0) {
      console.log(`[supervisor] VERCEL_AUTO_SYNC_OK -> https://kel02-online-sales-dashboard.vercel.app (origin=${origin})`);
    } else {
      console.error(`[supervisor] Vercel sync exited with code ${code}: ${out.slice(-300)}`);
    }
    if (pendingOriginSync && !shuttingDown) {
      pendingOriginSync = false;
      try {
        const cur = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'vercel-site', 'olap', 'failover-origin.json'), 'utf8'));
        if (cur && cur.origin) syncVercelProd(cur.origin);
      } catch {}
    }
  });
}

async function startTunnelSupervisor() {
  try { fs.unlinkSync(STATE_FILE); } catch {}
  const p = spawn(
    process.execPath,
    [path.join(__dirname, 'keep-ssh-tunnel.cjs'), '--provider', 'lhr', '--port', '8099', '--state', STATE_FILE],
    { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'pipe'] }
  );
  children.push(p);
  let lastVerified = null;

  p.stdout.on('data', async (chunk) => {
    const s = chunk.toString('utf8');
    process.stdout.write(s);
    const m = s.match(/ACTIVE_ORIGIN=(https:\/\/[^\s]+)/);
    if (m && m[1] !== lastVerified) {
      const origin = m[1].trim();
      lastVerified = origin;
      writeFailoverFiles(origin, 'localhost.run-ssh');
      await sleep(1500);
      try {
        const probe = await httpGet(`${origin}/olap/view.jsp?query=mondrian`, 20000);
        const ok = probe.status === 200 && /29[.,]358[.,]677/.test(probe.body);
        console.log(
          `[supervisor] PUBLIC_HTTPS_VERIFIED origin=${origin} status=${probe.status} len=${probe.body.length} hasTotal=${ok}`
        );
        if (ok) {
          syncVercelProd(origin);
        }
      } catch (e) {
        console.error(`[supervisor] Public probe warning: ${e.message}`);
      }
    }
  });
  p.stderr.on('data', (c) => process.stderr.write(c));
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    try { c.kill(); } catch {}
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

(async () => {
  await ensureMysql();
  await ensureTomcat();
  await ensureGateway();
  await startTunnelSupervisor();
})().catch((err) => {
  console.error('[supervisor] FATAL:', err.message);
  shutdown();
});
