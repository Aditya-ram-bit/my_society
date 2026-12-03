<#
  Share the MySociety demo as a temporary https website that opens on any phone or laptop.

  1. Copies only the app's public files from the last commit (index.html, css, js, fonts, img, demo) to a temp folder.
     Never .env, docs, migrations or scripts. Uncommitted changes are not included: commit them first.
  2. Serves that folder on this computer only (127.0.0.1).
  3. Opens a Cloudflare quick tunnel (free, no account) and prints the https link.

  The link works while this window stays open. Ctrl+C stops it; the next run gets a new link.
  Fingerprints (passkeys) work only at the address in Supabase, Authentication, Passkeys (js/config.js passkeyHosts).
  That is localhost now. To use fingerprints on this link, change both to its address (a new run gets a new one).

  Run:      powershell -ExecutionPolicy Bypass -File scripts\share.ps1
  Update:   powershell -ExecutionPolicy Bypass -File scripts\share.ps1 -Refresh
            (after a new commit: the running link shows it at once and keeps its address)
#>
param([int]$Port = 8780, [switch]$Refresh)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot

# 1. Public files only, from the last commit, into a fresh folder
$site = Join-Path $env:TEMP 'mysociety-share'
$fresh = Join-Path $env:TEMP 'mysociety-share-new'
$zip = Join-Path $env:TEMP 'mysociety-share.zip'
if (Test-Path $fresh) { Remove-Item $fresh -Recurse -Force }
git -C $repo archive --format=zip -o $zip HEAD index.html css js fonts img demo
if ($LASTEXITCODE -ne 0) { throw 'Could not copy the app files from git.' }
Expand-Archive -Path $zip -DestinationPath $fresh
Remove-Item $zip
$commit = git -C $repo rev-parse --short HEAD
if (git -C $repo status --porcelain -- index.html css js fonts img demo) {
  Write-Warning 'There are uncommitted changes to the app. The link shows the last commit only.'
}

if ($Refresh) {
  if (-not (Test-Path $site)) { throw 'No link is running. Start one without -Refresh.' }
  robocopy $fresh $site /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
  if ($LASTEXITCODE -ge 8) { throw 'Could not update the shared files.' }
  Remove-Item $fresh -Recurse -Force
  Write-Host "Updated. The open link now shows commit $commit; people may need to reload the page." -ForegroundColor Green
  exit 0
}
if (Test-Path $site) { Remove-Item $site -Recurse -Force }
Move-Item $fresh $site

$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $cf) { throw 'cloudflared is not installed. Install it with: winget install --id Cloudflare.cloudflared --exact' }
$py = (Get-Command python).Source

# 2. Web server on this computer only (first stop one left over from an earlier run)
Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
  $old = Get-CimInstance Win32_Process -Filter "ProcessId = $($_.OwningProcess)"
  if ($old -and $old.CommandLine -match 'share-server\.py') { Stop-Process -Id $old.ProcessId -Force }
}
$server =Start-Process -FilePath $py -ArgumentList @("`"$PSScriptRoot\share-server.py`"", $Port, "`"$site`"") -WindowStyle Hidden -PassThru
Start-Sleep -Milliseconds 800
if ($server.HasExited) { throw "The web server didn't start. Is port $Port in use? Run again with -Port 8781." }

# 3. The tunnel. cloudflared writes its messages to stderr, so don't stop on them.
$ErrorActionPreference = 'Continue'
try {
  Write-Host 'Opening the link (a few seconds)...'
  & $cf tunnel --no-autoupdate --url "http://127.0.0.1:$Port" 2>&1 | ForEach-Object {
    $line = "$_"
    if ($line -match 'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com') {
      Write-Host ''
      Write-Host "  Share this link: $($Matches[0])" -ForegroundColor Green
      Write-Host '  It works while this window stays open. Ctrl+C stops it.'
      Write-Host ''
    } elseif ($line -match 'status 429') {
      Write-Host "  Cloudflare is limiting new links from this network for now (too many in a short time). Keep this window open and run scripts\cloudflare-retry.ps1 in another: it retries every 90 seconds." -ForegroundColor Yellow
      Read-Host '  Press Enter to stop the server'
    } elseif ($line -match 'failed to request quick Tunnel') {
      Write-Host "  This network blocks Cloudflare's tunnel service. Connect the laptop to another network (a phone hotspot works) and run this again." -ForegroundColor Yellow
    } elseif ($line -match '\bERR\b') { Write-Host $line -ForegroundColor Yellow }
  }
} finally {
  if (-not $server.HasExited) { Stop-Process -Id $server.Id -Force }
  # A server restarted by hand while the link was open has another process id
  Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | ForEach-Object {
    $p = Get-CimInstance Win32_Process -Filter "ProcessId = $($_.OwningProcess)"
    if ($p -and $p.CommandLine -match 'share-server\.py') { Stop-Process -Id $p.ProcessId -Force }
  }
  Write-Host 'Stopped. The link no longer works.'
}
