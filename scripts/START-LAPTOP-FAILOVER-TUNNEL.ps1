<#
.SYNOPSIS
  Kelompok 02 — One-Command Laptop Tomcat 9 + Non-Cloudflare HTTPS Tunnel Auto-Failover.
  Bisa dijalankan dari folder mana saja:
  powershell -ExecutionPolicy Bypass -File "C:\Users\Haura Taqiya\Documents\kel02-release-worktree\scripts\START-LAPTOP-FAILOVER-TUNNEL.ps1"

.DESCRIPTION
  1. Menyalakan MySQL (:3306), Tomcat 9 Mondrian/JPivot 17-Toolbar (:8080), PHP API (:8098), dan Failover Gateway (:8099).
  2. Membuka tunnel HTTPS publik NON-CLOUDFLARE (OpenSSH localhost.run) dan mengawasi koneksi secara terus-menerus.
  3. Setiap kali URL tunnel terbentuk atau berotasi (~20 menit sekali), daemon OTOMATIS memverifikasi HTTP 200
     lalu men-deploy pembaruan origin ke Vercel Production dalam ~10 detik sehingga
     https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian TIDAK PERNAH MATI.
#>
param(
  [switch]$NoVercelSync,
  [switch]$PushFailoverJson,
  [switch]$Background,
  [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$repoRoot  = Split-Path -Parent $PSScriptRoot
$logDir    = 'C:\Kel02Local\logs'
$stateFile = Join-Path $logDir 'active-tunnel.json'
$supLog    = Join-Path $logDir 'failover-supervisor.log'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Stop-FailoverProcesses {
  Get-CimInstance Win32_Process | Where-Object {
    $_.CommandLine -match 'run-failover-daemon\.cjs|keep-ssh-tunnel\.cjs|local-failover-gateway\.cjs|localhost\.run'
  } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }
}

if ($Stop) {
  Write-Host '[Kel02-Failover] Menghentikan daemon tunnel & gateway failover...' -ForegroundColor Yellow
  Stop-FailoverProcesses
  Write-Host '[Kel02-Failover] Selesai dihentikan.' -ForegroundColor Green
  exit 0
}

Write-Host '======================================================================' -ForegroundColor Cyan
Write-Host ' KELOMPOK 02 — LAPTOP TOMCAT 9 + NON-CLOUDFLARE AUTO-FAILOVER DAEMON' -ForegroundColor Cyan
Write-Host '======================================================================' -ForegroundColor Cyan

# Cek apakah supervisor sudah berjalan dan sehat
$existingSup = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'run-failover-daemon\.cjs' }
if ($existingSup -and (Test-Path $stateFile)) {
  try {
    $st = Get-Content $stateFile -Raw | ConvertFrom-Json
    if ($st.origin) {
      $chk = Invoke-WebRequest -Uri "$($st.origin)/olap/view.jsp?query=mondrian" -UseBasicParsing -TimeoutSec 12
      if ($chk.StatusCode -eq 200 -and $chk.Content -match '29[.,]358[.,]677') {
        Write-Host "[AKTIF] Daemon failover sudah berjalan (PID $($existingSup[0].ProcessId))!" -ForegroundColor Green
        Write-Host "  Tunnel Non-Cloudflare Aktif : $($st.origin)/olap/view.jsp?query=mondrian" -ForegroundColor White
        Write-Host '  Vercel Utama (Auto-Sync)    : https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian' -ForegroundColor White
        exit 0
      }
    }
  } catch {}
}

# Bersihkan proses tunnel lama bila tidak sehat, lalu nyalakan supervisor baru
Stop-FailoverProcesses
Remove-Item $stateFile -Force -ErrorAction SilentlyContinue

$daemonArgs = @((Join-Path $repoRoot 'scripts\run-failover-daemon.cjs'))
if ($NoVercelSync) { $daemonArgs += '--no-vercel-sync' }

Write-Host '[1/3] Menyalakan MySQL (:3306) + Tomcat 9 (:8080) + Gateway (:8099) + OpenSSH Tunnel...'
$proc = Start-Process -FilePath 'node' -ArgumentList $daemonArgs -WorkingDirectory $repoRoot `
  -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput $supLog -RedirectStandardError (Join-Path $logDir 'failover-supervisor.err.log')

$verifiedOrigin = $null
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $stateFile) {
    try {
      $st = Get-Content $stateFile -Raw | ConvertFrom-Json
      if ($st.origin) {
        $pub = Invoke-WebRequest -Uri "$($st.origin)/olap/view.jsp?query=mondrian" -UseBasicParsing -TimeoutSec 15
        if ($pub.StatusCode -eq 200 -and $pub.Content -match '29[.,]358[.,]677') {
          $verifiedOrigin = $st.origin
          break
        }
      }
    } catch {}
  }
}

if (-not $verifiedOrigin) {
  throw "Daemon gagal memverifikasi tunnel dalam 60 detik. Periksa log: $supLog"
}

Write-Host "[2/3] TUNNEL NON-CLOUDFLARE AKTIF (HTTP 200): $verifiedOrigin" -ForegroundColor Green
Write-Host '[3/3] Menunggu sinkronisasi otomatis ke Vercel Production (~10 detik)...' -ForegroundColor Cyan

$vercelOk = $false
for ($j = 0; $j -lt 25; $j++) {
  Start-Sleep -Seconds 2
  try {
    $vr = Invoke-WebRequest -Uri 'https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian' -UseBasicParsing -TimeoutSec 15
    if ($vr.StatusCode -eq 200 -and $vr.Content -match '29[.,]358[.,]677') {
      $vercelOk = $true
      break
    }
  } catch {}
}

if ($PushFailoverJson) {
  $vercelFailoverPath = Join-Path $repoRoot 'vercel-site\olap\failover-origin.json'
  git -C $repoRoot add $vercelFailoverPath
  git -C $repoRoot commit -m "chore(failover): update active laptop Tomcat tunnel origin" 2>$null
  git -C $repoRoot push 2>$null
}

Write-Host ''
Write-Host '======================================================================' -ForegroundColor Green
Write-Host " FAILOVER BERJALAN DI BACKGROUND (PID $($proc.Id)) — AUTO-SYNC VERCEL AKTIF!" -ForegroundColor Green
Write-Host '  1. Vercel Utama (Dashboard Live MySQL) : https://kel02-online-sales-dashboard.vercel.app/' -ForegroundColor White
Write-Host '  2. Vercel Analysis (7 PB)              : https://kel02-online-sales-dashboard.vercel.app/analysis' -ForegroundColor White
Write-Host '  3. Vercel Eksplorasi (Sankey)          : https://kel02-online-sales-dashboard.vercel.app/eksplorasi' -ForegroundColor White
Write-Host '  4. Vercel OLAP JPivot (17 Toolbar)     : https://kel02-online-sales-dashboard.vercel.app/olap/view.jsp?query=mondrian' -ForegroundColor White
Write-Host "  5. Tunnel Langsung Non-Cloudflare      : $verifiedOrigin/olap/view.jsp?query=mondrian" -ForegroundColor White
Write-Host "  Status Vercel OLAP Sekarang            : $(if ($vercelOk) { 'HTTP 200 LIVE (TERVERIFIKASI)' } else { 'Sedang proses propagasi (~10 dtk)' })" -ForegroundColor Yellow
Write-Host '======================================================================' -ForegroundColor Green
Write-Host 'Catatan: Daemon tetap hidup di background & otomatis meng-update Vercel setiap kali domain tunnel berotasi.'
Write-Host "Untuk menghentikan: powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Stop"
