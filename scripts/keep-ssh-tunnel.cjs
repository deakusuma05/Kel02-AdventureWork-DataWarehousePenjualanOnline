'use strict';
/**
 * Kelompok 02 — Persistent Non-Cloudflare HTTPS Tunnel Keeper
 * Keeps an OpenSSH reverse tunnel (localhost.run on port 22, or pinggy.io on port 443)
 * or ngrok / localtunnel alive with stdin open, writes the active public HTTPS origin
 * to a state file, and auto-reconnects if the connection drops.
 *
 * Usage:
 *   node scripts/keep-ssh-tunnel.cjs [--provider lhr|pinggy|localtunnel|ngrok] [--port 8099] [--state C:\Kel02Local\logs\active-tunnel.json]
 */
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const args = process.argv.slice(2);
function getArg(flag, defVal) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : defVal;
}

const provider = getArg('--provider', process.env.KEL02_TUNNEL_PROVIDER || 'lhr').toLowerCase();
const localPort = Number(getArg('--port', process.env.KEL02_GATEWAY_PORT || '8099'));
const stateFile = getArg('--state', path.join('C:\\Kel02Local\\logs', 'active-tunnel.json'));
const keyFile = getArg('--key', path.join(os.homedir(), '.ssh', 'kel02_tunnel_ed25519'));

fs.mkdirSync(path.dirname(stateFile), { recursive: true });
fs.mkdirSync(path.dirname(keyFile), { recursive: true });

const sshBin = fs.existsSync('C:\\Windows\\System32\\OpenSSH\\ssh.exe')
  ? 'C:\\Windows\\System32\\OpenSSH\\ssh.exe'
  : 'ssh';
const keygenBin = fs.existsSync('C:\\Windows\\System32\\OpenSSH\\ssh-keygen.exe')
  ? 'C:\\Windows\\System32\\OpenSSH\\ssh-keygen.exe'
  : 'ssh-keygen';

if ((provider === 'lhr' || provider === 'pinggy') && !fs.existsSync(keyFile)) {
  spawnSync(keygenBin, ['-t', 'ed25519', '-f', keyFile, '-N', '', '-q'], { stdio: 'ignore' });
}

let currentChild = null;
let shuttingDown = false;

function saveState(origin, extra = {}) {
  const payload = {
    provider,
    local_port: localPort,
    origin,
    olap_url: origin ? `${origin}/olap/view.jsp?query=mondrian` : null,
    updated_at: new Date().toISOString(),
    pid: process.pid,
    ...extra
  };
  fs.writeFileSync(stateFile, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`[kel02-tunnel] ACTIVE_ORIGIN=${origin}`);
}

function extractUrl(text) {
  // localhost.run JSON or text
  let m = text.match(/"address"\s*:\s*"([a-z0-9.-]+\.(?:lhr\.life|localhost\.run))"/i);
  if (m && !m[1].startsWith('admin.')) return `https://${m[1]}`;
  m = text.match(/https:\/\/([a-z0-9.-]+\.lhr\.life)/i);
  if (m && !m[1].startsWith('admin.')) return `https://${m[1]}`;
  // pinggy.io
  m = text.match(/https:\/\/([a-z0-9.-]+\.pinggy\.link)/i);
  if (m) return `https://${m[1]}`;
  // localtunnel
  m = text.match(/https:\/\/([a-z0-9-]+\.loca\.lt)/i);
  if (m) return `https://${m[1]}`;
  // ngrok
  m = text.match(/https:\/\/([a-z0-9-]+\.ngrok(?:-free)?\.(?:app|io))/i);
  if (m) return `https://${m[1]}`;
  return null;
}

function startTunnel() {
  if (shuttingDown) return;

  let cmd, cmdArgs;
  if (provider === 'pinggy') {
    // Non-Cloudflare SSH over TCP 443 (works even when port 22 is blocked by campus firewall)
    cmd = sshBin;
    cmdArgs = [
      '-T',
      '-p', '443',
      '-i', keyFile,
      '-o', 'IdentitiesOnly=yes',
      '-o', 'StrictHostKeyChecking=accept-new',
      '-o', 'ServerAliveInterval=20',
      '-o', 'ServerAliveCountMax=3',
      '-o', 'ExitOnForwardFailure=yes',
      `-R0:127.0.0.1:${localPort}`,
      'a.pinggy.io'
    ];
  } else if (provider === 'localtunnel') {
    if (process.platform === 'win32') {
      cmd = 'cmd.exe';
      cmdArgs = ['/c', 'npx', '--yes', 'localtunnel', '--port', String(localPort)];
    } else {
      cmd = 'npx';
      cmdArgs = ['--yes', 'localtunnel', '--port', String(localPort)];
    }
  } else if (provider === 'ngrok') {
    cmd = fs.existsSync('C:\\laragon\\bin\\ngrok\\ngrok.exe') ? 'C:\\laragon\\bin\\ngrok\\ngrok.exe' : 'ngrok';
    cmdArgs = ['http', String(localPort), '--log=stdout'];
  } else {
    // Default: localhost.run via OpenSSH (zero account, zero interstitial, TLS terminated)
    cmd = sshBin;
    cmdArgs = [
      '-T',
      '-i', keyFile,
      '-o', 'IdentitiesOnly=yes',
      '-o', 'StrictHostKeyChecking=accept-new',
      '-o', 'ServerAliveInterval=20',
      '-o', 'ServerAliveCountMax=3',
      '-o', 'ExitOnForwardFailure=yes',
      '-R', `80:127.0.0.1:${localPort}`,
      'localhost.run', '--', '--output', 'json'
    ];
  }

  console.log(`[kel02-tunnel] Starting ${provider} tunnel -> 127.0.0.1:${localPort} ...`);
  // Keep stdin as 'pipe' (NEVER 'ignore' / -n) so OpenSSH keeps the remote session open!
  const child = spawn(cmd, cmdArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
  currentChild = child;

  let lastOrigin = null;
  let buf = '';

  const onChunk = (chunk) => {
    const str = chunk.toString('utf8');
    buf = (buf + str).slice(-8192);
    const url = extractUrl(str) || extractUrl(buf);
    if (url && url !== lastOrigin) {
      lastOrigin = url;
      saveState(url);
    }
  };

  child.stdout.on('data', onChunk);
  child.stderr.on('data', onChunk);

  child.on('exit', (code, sig) => {
    console.error(`[kel02-tunnel] Process exited (code=${code}, sig=${sig}).`);
    if (!shuttingDown) {
      setTimeout(startTunnel, 2500);
    }
  });
}

process.on('SIGINT', () => {
  shuttingDown = true;
  if (currentChild) try { currentChild.kill(); } catch {}
  process.exit(0);
});
process.on('SIGTERM', () => {
  shuttingDown = true;
  if (currentChild) try { currentChild.kill(); } catch {}
  process.exit(0);
});

startTunnel();
