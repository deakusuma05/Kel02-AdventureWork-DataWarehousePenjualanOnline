# Kelompok 02 - regenerate MANIFEST.json + SHA256SUMS after review.
# Run from the deployment directory (or pass its path): pwsh -File tools/regenerate-manifest.ps1 [deployment-dir]
# Rules: every packaged file is hashed except MANIFEST.json and SHA256SUMS
# themselves (they cannot contain their own hash). Existing entry order is
# preserved so the diff stays reviewable; new files are appended sorted.
param([string]$Pkg = (Get-Location).Path)
$ErrorActionPreference = 'Stop'
$Pkg = (Resolve-Path $Pkg).Path
$sumsPath = Join-Path $Pkg 'SHA256SUMS'
$manifestPath = Join-Path $Pkg 'MANIFEST.json'
$exclude = @('MANIFEST.json', 'SHA256SUMS')

function Get-RelFiles {
  Get-ChildItem $Pkg -Recurse -File -Force |
    ForEach-Object { $_.FullName.Substring($Pkg.Length + 1).Replace('\', '/') } |
    Where-Object { $exclude -notcontains $_ } |
    Sort-Object
}

$all = Get-RelFiles
$hash = @{}
foreach ($rel in $all) { $hash[$rel] = (Get-FileHash (Join-Path $Pkg $rel) -Algorithm SHA256).Hash.ToLower() }

$order = New-Object System.Collections.Generic.List[string]
if (Test-Path $sumsPath) {
  foreach ($line in Get-Content $sumsPath) {
    if ($line -match '^[a-f0-9]{64}  (.+)$') {
      $rel = $Matches[1]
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
[IO.File]::WriteAllText($manifestPath, $json + "`n", (New-Object System.Text.UTF8Encoding($false)))
Write-Output "MANIFEST.json + SHA256SUMS: $($order.Count) entri"
