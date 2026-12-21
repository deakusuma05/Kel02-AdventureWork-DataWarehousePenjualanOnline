<#
.SYNOPSIS
  Kelompok 02 — One-Command Laptop Tomcat 9 + Non-Cloudflare HTTPS Tunnel Failover.
  Gunakan skrip ini apabila server kampus LXC (kel02-dwo.islab.web.id) sedang down / HTTP 530 / maintenance.

.DESCRIPTION
  1. Menyalakan MySQL lokal (:3306), Tomcat 9 Mondrian/JPivot (:8080), PHP API (:8098), dan Unified Gateway (:8099).
  2. Membuka tunnel HTTPS publik NON-CLOUDFLARE ke gateway laptop (:8099) dengan urutan auto-fallback:
       - Provider 'lhr'         : OpenSSH bawaan Windows -> localhost.run (tanpa akun, tanpa Cloudflare)
       - Provider 'pinggy'      : OpenSSH port 443 -> a.pinggy.io (tembus firewall kampus yang memblokir port 22)
       - Provider 'localtunnel' : Node npx localtunnel (HTTPS port 443)
       - Provider 'ngrok'       : ngrok http 8099 (jika authtoken ngrok terpasang)
  3. Memverifikasi /olap/view.jsp?query=mondrian mengembalikan HTTP 200 tabel JPivot native.
  4. Menyimpan origin tunnel ke vercel-site/olap/failover-origin.json dan (opsional -DeployVercel) memperbarui
     https://kel02-online-sales-dashboard.vercel.app agar otomatis failover ke Tomcat laptop.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts\START-LAPTOP-FAILOVER-TUNNEL.ps1
  powershell -ExecutionPolicy Bypass -File scripts\START-LAPTOP-FAILOVER-TUNNEL.ps1 -Provider pinggy -DeployVercel
#>
param(
  [ValidateSet('auto', 'lhr', 'pinggy', 'localtunnel', 'ngrok')]
  [string]$Provider = 'auto',
  [int]$GatewayPort = 8099,
  [switch]$DeployVercel,
  [switch]$PushFailoverJson,
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$logDir   = 'C:\Kel02Local\logs'
$stateFile = Join-Path $logDir 'active-tunnel.json'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

if ($Stop) {
  Write-Host '[Kel02-Failover] Menghentikan proses tunnel & gateway failover...' -ForegroundColor Yellow
  Get-CimInstance Win32_Process | Where-Object {
    $_.CommandLine -match 'keep-ssh-tunnel\.cjs|local-failover-gateway\.cjs|localhost\.run|pinggy\.io|localtunnel'
  } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
  Write-Host '[Kel02-Failover] Selesai dihentikan.' -ForegroundColor Green
  exit 0
}

Write-Host '==================================================================' -ForegroundColor Cyan
Write-Host ' KELOMPOK 02 — LAPTOP TOMCAT 9 + NON-CLOUDFLARE TUNNEL FAILOVER' -ForegroundColor Cyan
Write-Host '==================================================================' -ForegroundColor Cyan

# 1. Pastikan MySQL 3306 hidup
if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
  $laragonMysqld = 'C:\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe'
  $laragonIni    = 'C:\laragon\bin\mysql\mysql-8.4.3-winx64\my.ini'
  $xamppMysqld   = 'C:\xampp\mysql\bin\mysqld.exe'
  if (Test-Path $laragonMysqld) {
    Write-Host '[1/5] Menyalakan MySQL Laragon (:3306)...'
    Start-Process -FilePath $laragonMysqld -ArgumentList @("--defaults-file=$laragonIni") `
      -WorkingDirectory (Split-Path $laragonMysqld) -WindowStyle Hidden
  } elseif (Test-Path $xamppMysqld) {
    Write-Host '[1/5] Menyalakan MySQL XAMPP (:3306)...'
    Start-Process -FilePath $xamppMysqld -WorkingDirectory (Split-Path $xamppMysqld) -WindowStyle Hidden
  }
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 500
    if (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue) { break }
  }
}
if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
  throw 'MySQL belum aktif di 127.0.0.1:3306. Nyalakan MySQL dari Laragon/XAMPP terlebih dahulu.'
}
Write-Host '[1/5] MySQL aktif di 127.0.0.1:3306' -ForegroundColor Green

# 2. Pastikan Tomcat 9 (:8080) hidup
if (-not (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue)) {
  if (Test-Path 'C:\Kel02Local\start-local-tomcat.ps1') {
    Write-Host '[2/5] Menyalakan Tomcat 9 lokal (C:\Kel02Local\tomcat9 :8080)...'
    Push-Location 'C:\Kel02Local'
    try { & 'C:\Kel02Local\start-local-tomcat.ps1' } finally { Pop-Location }
  } else {
    throw 'Tomcat belum aktif di 127.0.0.1:8080. Nyalakan Tomcat 9 terlebih dahulu.'
  }
}
Write-Host '[2/5] Tomcat 9 Mondrian/JPivot aktif di 127.0.0.1:8080' -ForegroundColor Green

# 3. Pastikan Unified Failover Gateway (:8099) + PHP API (:8098) hidup
$gwAlive = $false
try {
  $r = Invoke-WebRequest -Uri "http://127.0.0.1:$GatewayPort/olap/view.jsp?query=mondrian" -UseBasicParsing -TimeoutSec 6
  if ($r.StatusCode -eq 200) { $gwAlive = $true }
} catch {}

if (-not $gwAlive) {
  Write-Host "[3/5] Menyalakan Unified Gateway (:$GatewayPort) & PHP API (:8098)..."
  foreach ($pt in @(8098, $GatewayPort)) {
    Get-NetTCPConnection -LocalPort $pt -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique |
      Where-Object { $_ -gt 0 } |
      ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
  }
  $env:KEL02_APP_ROOT = Join-Path $repoRoot 'deployment\app'
  $env:KEL02_GATEWAY_PORT = "$GatewayPort"
  Start-Process -FilePath 'node' `
    -ArgumentList @((Join-Path $repoRoot 'scripts\local-failover-gateway.cjs'), '--with-php') `
    -WorkingDirectory $repoRoot -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $logDir 'failover-gateway.out.log') `
    -RedirectStandardError (Join-Path $logDir 'failover-gateway.err.log')
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $chk = Invoke-WebRequest -Uri "http://127.0.0.1:$GatewayPort/olap/view.jsp?query=mondrian" -UseBasicParsing -TimeoutSec 8
      if ($chk.StatusCode -eq 200) { $gwAlive = $true; break }
    } catch {}
  }
}
if (-not $gwAlive) { throw "Gateway lokal gagal merespons HTTP 200 di port $GatewayPort." }
Write-Host "[3/5] Gateway & JPivot lokal siap (HTTP 200 di http://127.0.0.1:$GatewayPort/olap/view.jsp?query=mondrian)" -ForegroundColor Green

# 4. Buka Tunnel Non-Cloudflare dengan auto-fallback
$providerOrder = if ($Provider -eq 'auto') { @('lhr', 'pinggy', 'localtunnel') } else { @($Provider) }
$verifiedOrigin = $null
$usedProvider = $null

foreach ($prov in $providerOrder) {
  Write-Host "[4/5] Mencoba membuka tunnel non-Cloudflare provider '$prov'..."
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'keep-ssh-tunnel\.cjs' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Remove-Item $stateFile -Force -ErrorAction SilentlyContinue

  Start-Process -FilePath 'node' `
    -ArgumentList @((Join-Path $repoRoot 'scripts\keep-ssh-tunnel.cjs'), '--provider', $prov, '--port', "$GatewayPort", '--state', $stateFile) `
    -WorkingDirectory $repoRoot -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $logDir "tunnel-$prov.out.log") `
    -RedirectStandardError (Join-Path $logDir "tunnel-$prov.err.log")

  $candidateOrigin = $null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 600
    if (Test-Path $stateFile) {
      try {
        $st = Get-Content $stateFile -Raw | ConvertFrom-Json
        if ($st.origin) { $candidateOrigin = $st.origin; break }
      } catch {}
    }
  }
  if (-not $candidateOrigin) {
    Write-Host "      Provider '$prov' tidak mengembalikan URL dalam batas waktu." -ForegroundColor Yellow
    continue
  }

  # Verifikasi publik end-to-end (dengan header bypass interstitial)
  Start-Sleep -Seconds 2
  try {
    $hdrs = @{ 'ngrok-skip-browser-warning' = '1'; 'bypass-tunnel-reminder' = 'true' }
    $pub = Invoke-WebRequest -Uri "$candidateOrigin/olap/view.jsp?query=mondrian" -Headers $hdrs -UseBasicParsing -TimeoutSec 20
    if ($pub.StatusCode -eq 200 -and $pub.Content -match '29[.,]358[.,]677') {
      $verifiedOrigin = $candidateOrigin
      $usedProvider = $prov
      break
    }
  } catch {
    Write-Host "      Probe publik '$candidateOrigin' belum siap: $($_.Exception.Message)" -ForegroundColor Yellow
  }
}

if (-not $verifiedOrigin) {
  throw 'Semua provider tunnel gagal terhubung. Periksa koneksi internet laptop.'
}

Write-Host "[4/5] TUNNEL NON-CLOUDFLARE AKTIF ($usedProvider): $verifiedOrigin" -ForegroundColor Green

# 5. Tulis failover-origin.json untuk Vercel proxy
$failoverPayload = @{
  origin     = $verifiedOrigin
  provider   = $usedProvider
  updated_at = (Get-Date).ToUniversalTime().ToString('o')
  note       = 'Active laptop Tomcat 9 failover origin when campus LXC (kel02-dwo.islab.web.id) is offline'
} | ConvertTo-Json -Depth 4

$vercelFailoverPath = Join-Path $repoRoot 'vercel-site\olap\failover-origin.json'
[System.IO.File]::WriteAllText($vercelFailoverPath, $failoverPayload + "`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Host "[5/5] Disimpan ke $vercelFailoverPath" -ForegroundColor Green

if ($DeployVercel) {
  Write-Host '[Vercel] Men-deploy pembaruan failover origin ke Vercel Production...' -ForegroundColor Cyan
  Push-Location (Join-Path $repoRoot 'vercel-site')
  try {
    & vercel deploy --prod --yes
  } finally {
    Pop-Location
  }
}

if ($PushFailoverJson) {
  git -C $repoRoot add $vercelFailoverPath
  git -C $repoRoot commit -m "chore(failover): update active laptop Tomcat tunnel origin ($usedProvider)"
  git -C $repoRoot push
}

Write-Host ''
Write-Host '==================================================================' -ForegroundColor Green
Write-Host ' FAILOVER AKTIF — LINK PUBLIK SIAP DIAKSES SEMUA PERANGKAT:' -ForegroundColor Green
Write-Host "  1. Full Website (Non-Cloudflare Tunnel) : $verifiedOrigin/" -ForegroundColor White
Write-Host "  2. Analysis 7 PB (Live MySQL Laptop)    : $verifiedOrigin/analysis" -ForegroundColor White
Write-Host "  3. Eksplorasi Sankey                    : $verifiedOrigin/eksplorasi" -ForegroundColor White
Write-Host "  4. OLAP JPivot Native (17 Toolbar)      : $verifiedOrigin/olap/view.jsp?query=mondrian" -ForegroundColor White
Write-Host '  5. Vercel Utama (Auto-Failover OLAP)    : https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian' -ForegroundColor White
Write-Host '==================================================================' -ForegroundColor Green
Write-Host 'Untuk menghentikan: powershell -ExecutionPolicy Bypass -File scripts\START-LAPTOP-FAILOVER-TUNNEL.ps1 -Stop'
