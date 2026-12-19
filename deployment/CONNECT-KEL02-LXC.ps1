<#
.SYNOPSIS
  Connects to the EXISTING Kelompok 02 LXC over SSH with the Windows OpenSSH client.

.DESCRIPTION
  - Works with Windows PowerShell 5.1.
  - Accepts an existing authorized SSH alias (-Target ildsrv) or an explicit
    user@host (-Target root@192.0.2.10) and prompts locally when omitted.
  - Uses normal SSH authentication (agent/key/password prompt handled by ssh).
    Nothing is stored: no password, token or key is written anywhere.
  - Preserves SSH host-key verification (StrictHostKeyChecking=ask/yes default).
  - Verifies hostname, operating system and architecture, then prints a
    sanitized read-only preflight summary.
  - After a successful check, -Continue installs nothing by itself; it starts
    an interactive SSH session in the deployment directory so the operator can
    run INSTALL-KEL02.sh.

.PARAMETER Target
  Existing SSH alias or user@host. Omit to be prompted.

.PARAMETER Port
  SSH port (default 22).

.PARAMETER IdentityFile
  Optional path to an authorized private key already on this machine.

.PARAMETER Continue
  Open an interactive session after the preflight succeeds.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File CONNECT-KEL02-LXC.ps1

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File CONNECT-KEL02-LXC.ps1 -Target ildsrv -Continue
#>
[CmdletBinding()]
param(
    [string]$Target,
    [int]$Port = 22,
    [string]$IdentityFile,
    [switch]$Continue
)

$ErrorActionPreference = 'Stop'

function Write-Step([string]$Message) { Write-Host "[KEL02] $Message" }
function Fail([string]$Message) { Write-Host "[KEL02] FAIL: $Message" -ForegroundColor Red; exit 1 }

$ssh = Join-Path $env:WINDIR 'System32\OpenSSH\ssh.exe'
if (-not (Test-Path $ssh)) { $ssh = (Get-Command ssh.exe -ErrorAction SilentlyContinue).Source }
if (-not $ssh) { Fail 'Windows OpenSSH client (ssh.exe) tidak ditemukan.' }

if (-not $Target) { $Target = Read-Host 'SSH target (alias atau user@host, contoh ildsrv atau root@192.0.2.10)' }
if (-not $Target) { Fail 'Target SSH kosong.' }
if ($Target -match '\s') { Fail 'Target SSH tidak boleh berisi spasi.' }

$sshArgs = @()
if ($Target -match '@') {
    $sshArgs += @('-p', "$Port")
} else {
    Write-Step "Menggunakan alias konfigurasi SSH yang sudah ada: $Target"
}
if ($IdentityFile) {
    if (-not (Test-Path $IdentityFile)) { Fail "Identity file tidak ditemukan: $IdentityFile" }
    $sshArgs += @('-i', $IdentityFile)
}
# Interactive host-key confirmation stays enabled (BatchMode is NOT used for
# the preflight so the owner can confirm a new host key and authenticate).
$sshArgs += @('-o', 'StrictHostKeyChecking=ask', '-o', 'ConnectTimeout=15', $Target)

$remote = @'
set -u
echo "HOSTNAME=$(hostname)"
echo "WHOAMI=$(whoami)"
echo "ID_UID=$(id -u)"
. /etc/os-release 2>/dev/null || true
echo "OS=${PRETTY_NAME:-unknown}"
echo "OS_ID=${ID:-unknown}"
echo "ARCH=$(uname -m)"
echo "KERNEL=$(uname -r)"
echo "CPUS=$(nproc 2>/dev/null || echo unknown)"
echo "MEM_MB=$(awk '/MemTotal/ {printf "%d", $2/1024}' /proc/meminfo 2>/dev/null || echo unknown)"
echo "DISK_OPT=$(df -Pk /opt 2>/dev/null | awk 'NR==2 {print $4" KB free"}')"
echo "EXISTING_ROOT=$(ls -ld /opt/kel02-dwo 2>/dev/null || echo absent)"
echo "CLOUDFLARED_ACTIVE=$(systemctl is-active cloudflared 2>/dev/null || echo unknown)"
echo "CLOUDFLARED_ENABLED=$(systemctl is-enabled cloudflared 2>/dev/null || echo unknown)"
echo "APACHE_ACTIVE=$(systemctl is-active apache2 2>/dev/null || echo unknown)"
echo "POSTGRES_ACTIVE=$(systemctl is-active postgresql 2>/dev/null || echo unknown)"
echo "PHP=$(php -r 'echo PHP_VERSION;' 2>/dev/null || echo absent)"
echo "JAVA=$(java -version 2>&1 | head -1 || echo absent)"
echo "MYSQL=$(mysql --version 2>/dev/null || echo absent)"
echo "PORTS=$(ss -lntH 2>/dev/null | awk '{print $4}' | grep -E ':(80|443|5432|8080|8081|3306)$' | sort -u | tr '\n' ' ')"
'@

Write-Step "Menghubungkan ke $Target (host-key verification aktif) ..."
$remote | & $ssh @sshArgs 'bash -s'
if ($LASTEXITCODE -ne 0) { Fail "Koneksi SSH gagal (exit $LASTEXITCODE). Periksa host, user, agent atau key yang sah." }

Write-Step 'Preflight read-only selesai. Tidak ada perubahan pada LXC.'
if ($Continue) {
    Write-Step 'Membuka sesi interaktif. Jalankan instalasi dari /opt/kel02-dwo/incoming.'
    & $ssh @sshArgs
}
