<#
.SYNOPSIS
  Transfers the Kelompok 02 Linux deployment ZIP to the EXISTING LXC over SCP.

.DESCRIPTION
  - Windows PowerShell 5.1 + Windows OpenSSH scp/sftp.
  - Verifies the local ZIP SHA256 before transfer.
  - Transfers ONLY the public package ZIP, its .sha256 file and INSTALL-KEL02.sh.
    The private database dump and any secret file must be transferred
    separately by the owner, never through this script.
  - Verifies the remote checksum after transfer.
  - Never stores passwords, tokens or keys.

.PARAMETER Target
  SSH alias or user@host (prompted when omitted).

.PARAMETER PackageZip
  Path to KEL02-LINUX-DEPLOYMENT.zip.

.PARAMETER RemoteDir
  Remote destination directory (default /opt/kel02-dwo/incoming).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File TRANSFER-KEL02-LXC.ps1 -Target ildsrv
#>
[CmdletBinding()]
param(
    [string]$Target,
    [string]$PackageZip = (Join-Path $PSScriptRoot 'KEL02-LINUX-DEPLOYMENT.zip'),
    [int]$Port = 22,
    [string]$IdentityFile,
    [string]$RemoteDir = '/opt/kel02-dwo/incoming'
)

$ErrorActionPreference = 'Stop'
function Write-Step([string]$Message) { Write-Host "[KEL02] $Message" }
function Fail([string]$Message) { Write-Host "[KEL02] FAIL: $Message" -ForegroundColor Red; exit 1 }

$scp = Join-Path $env:WINDIR 'System32\OpenSSH\scp.exe'
$ssh = Join-Path $env:WINDIR 'System32\OpenSSH\ssh.exe'
if (-not (Test-Path $scp)) { Fail 'scp.exe tidak ditemukan (Windows OpenSSH Client).' }
if (-not (Test-Path $ssh)) { Fail 'ssh.exe tidak ditemukan (Windows OpenSSH Client).' }

if (-not $Target) { $Target = Read-Host 'SSH target (alias atau user@host)' }
if (-not $Target) { Fail 'Target SSH kosong.' }

if (-not (Test-Path $PackageZip)) { Fail "Paket tidak ditemukan: $PackageZip" }
$PackageZip = (Resolve-Path $PackageZip).Path
$shaFile = "$PackageZip.sha256"
if (-not (Test-Path $shaFile)) { Fail "Checksum tidak ditemukan: $shaFile" }

$expected = ((Get-Content $shaFile -Raw) -split '\s+')[0].Trim().ToLower()
$actual = (Get-FileHash $PackageZip -Algorithm SHA256).Hash.ToLower()
if ($expected -ne $actual) { Fail "Checksum lokal tidak cocok: expected=$expected actual=$actual" }
Write-Step "Checksum lokal OK: $actual"

$scpArgs = @()
$sshArgs = @()
if ($Target -match '@') { $scpArgs += @('-P', "$Port"); $sshArgs += @('-p', "$Port") }
if ($IdentityFile) { $scpArgs += @('-i', $IdentityFile); $sshArgs += @('-i', $IdentityFile) }
$scpArgs += @('-o', 'StrictHostKeyChecking=ask')
$sshArgs += @('-o', 'StrictHostKeyChecking=ask', $Target)

Write-Step "Membuat direktori remote $RemoteDir ..."
& $ssh @sshArgs "mkdir -p '$RemoteDir' && chmod 700 '$RemoteDir'"
if ($LASTEXITCODE -ne 0) { Fail 'Tidak dapat membuat direktori remote atau koneksi gagal.' }

$files = @($PackageZip, $shaFile)
$installer = Join-Path $PSScriptRoot 'INSTALL-KEL02.sh'
if (Test-Path $installer) { $files += $installer }

Write-Step "Mentransfer $($files.Count) file ke ${Target}:$RemoteDir ..."
& $scp @scpArgs @files "${Target}:$RemoteDir/"
if ($LASTEXITCODE -ne 0) { Fail "Transfer gagal (exit $LASTEXITCODE)." }

$zipName = Split-Path $PackageZip -Leaf
Write-Step 'Memverifikasi checksum remote ...'
& $ssh @sshArgs "cd '$RemoteDir' && sha256sum -c '$zipName.sha256'"
if ($LASTEXITCODE -ne 0) { Fail 'Checksum remote tidak cocok.' }

Write-Step 'Transfer selesai. Paket privat (dump database) TIDAK ditransfer oleh skrip ini.'
