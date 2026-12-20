# Kelompok 02 - regenerate MANIFEST.json + SHA256SUMS after review.
# Run from the deployment directory (or pass its path): pwsh -File tools/regenerate-manifest.ps1 [deployment-dir]
# Rules:
#   - Every packaged file is hashed except MANIFEST.json and SHA256SUMS
#     themselves (they cannot contain their own hash).
#   - Every .git directory is excluded, including nested ones: Git metadata is
#     not part of the package and is never shipped to the server.
#   - Every hashed file is read as UTF-8 with LF endings (the .gitattributes
#     contract), so a Windows checkout with CRLF produces the same hash as a
#     fresh Linux clone. Binary files are left untouched.
#   - Existing entry order is preserved so the diff stays reviewable; new
#     files are appended sorted.
param([string]$Pkg = (Get-Location).Path)
$ErrorActionPreference = 'Stop'
$Pkg = (Resolve-Path $Pkg).Path
$sumsPath = Join-Path $Pkg 'SHA256SUMS'
$manifestPath = Join-Path $Pkg 'MANIFEST.json'
$exclude = @('MANIFEST.json', 'SHA256SUMS')
$textExt = @('.sh', '.css', '.js', '.mjs', '.html', '.jsp', '.jspf', '.xml', '.xsd', '.md', '.json',
             '.template', '.conf', '.txt', '.ps1', '.sql', '.properties', '.env', '.yml', '.yaml')

function Get-RelFiles {
  # Enumerate the package without ever descending into Git metadata (also
  # nested .git directories): the exclusion happens before recursion.
  $out = New-Object System.Collections.Generic.List[string]
  $queue = New-Object System.Collections.Generic.Queue[string]
  $queue.Enqueue($Pkg)
  while ($queue.Count -gt 0) {
    $dir = $queue.Dequeue()
    foreach ($item in Get-ChildItem -LiteralPath $dir -Force) {
      if ($item.PSIsContainer) {
        if ($item.Name -ne '.git') { $queue.Enqueue($item.FullName) }
      } else {
        $out.Add($item.FullName.Substring($Pkg.Length + 1).Replace('\', '/'))
      }
    }
  }
  $out | Where-Object { $exclude -notcontains $_ } | Sort-Object
}

# Byte-identical hashing: text is normalised at byte level (UTF-8 BOM removed,
# CRLF -> LF, every other byte unchanged) so a Windows checkout and a Linux
# checkout produce the same hash without re-encoding legacy files. Binaries are
# hashed raw. scripts/verify-package.sh applies exactly the same rule.
function Get-NormalizedHash([string]$path) {
  if ($textExt -contains ([IO.Path]::GetExtension($path)).ToLower()) {
    $bytes = [IO.File]::ReadAllBytes($path)
    $start = 0
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { $start = 3 }
    $out = New-Object System.Collections.Generic.List[byte]
    for ($i = $start; $i -lt $bytes.Length; $i++) {
      if ($bytes[$i] -eq 13 -and $i + 1 -lt $bytes.Length -and $bytes[$i + 1] -eq 10) { continue }
      $out.Add($bytes[$i])
    }
    $sha = [Security.Cryptography.SHA256]::Create()
    return (($sha.ComputeHash($out.ToArray()) | ForEach-Object { $_.ToString('x2') }) -join '')
  }
  return (Get-FileHash $path -Algorithm SHA256).Hash.ToLower()
}

$all = Get-RelFiles
$hash = @{}
foreach ($rel in $all) { $hash[$rel] = Get-NormalizedHash (Join-Path $Pkg $rel) }

$order = New-Object System.Collections.Generic.List[string]
if (Test-Path $sumsPath) {
  foreach ($line in Get-Content $sumsPath) {
    if ($line -match '^[a-f0-9]{64}  (.+)$') {
      $rel = $Matches[1]
      # Keep the reviewed order but only for files still packaged: Git
      # metadata and removed files are dropped from the list.
      if ($hash.ContainsKey($rel) -and -not $order.Contains($rel)) { $order.Add($rel) }
    }
  }
}
foreach ($rel in $all) { if (-not $order.Contains($rel)) { $order.Add($rel) } }

$sb = New-Object System.Text.StringBuilder
foreach ($rel in $order) { [void]$sb.Append("$($hash[$rel])  $rel`n") }
[IO.File]::WriteAllText($sumsPath, $sb.ToString(), (New-Object System.Text.UTF8Encoding($false)))

$old = if (Test-Path $manifestPath) { (Get-Content $manifestPath -Raw | ConvertFrom-Json) } else { $null }
$files = foreach ($rel in $order) {
  [ordered]@{
    path   = $rel
    size   = (Get-Item (Join-Path $Pkg $rel)).Length
    sha256 = $hash[$rel]
  }
}
$manifest = [ordered]@{
  name         = if ($old) { $old.name } else { 'KEL02-LINUX-DEPLOYMENT' }
  version      = (Get-Content (Join-Path $Pkg 'VERSION') -Raw).Trim()
  platform     = if ($old) { $old.platform } else { 'linux-x86_64 (Ubuntu 22.04)' }
  status       = if ($old) { $old.status } else { 'STAGING ONLY - DEPLOYMENT BLOCKED - DO NOT PUBLISH' }
  generated_at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  file_count   = $order.Count
  files        = @($files)
}
# Keep the reviewed compact layout: 2-space header, one file per line.
$head = [ordered]@{}
foreach ($k in 'name','version','platform','status','generated_at','file_count') { $head[$k] = $manifest[$k] }
$headJson = (($head | ConvertTo-Json -Depth 3) -replace '^\{\r?\n', '' -replace '\r?\n\}$', '') -replace '(?m)^    ', '  '
$headJson = $headJson -replace '":  ', '": '
$fileLines = ($files | ForEach-Object { '    {"path": "' + $_.path + '", "size": ' + $_.size + ', "sha256": "' + $_.sha256 + '"}' }) -join ",`n"
$json = "{`n$headJson,`n  `"files`": [`n$fileLines`n  ]`n}"
[IO.File]::WriteAllText($manifestPath, ($json -replace "`r`n", "`n") + "`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output "MANIFEST.json + SHA256SUMS: $($order.Count) entri"
