<#
  Get a Cloudflare quick link for a share server that is already running (scripts/share.ps1 or share-server.py).
  Cloudflare refuses new quick links for a while (status 429) after several in a short time, for example after
  a crash and restarts. This retries every 90 seconds without touching the server, so any other link keeps working.
  The link is printed and saved to %TEMP%\mysociety-cloudflare-link.txt. The window must stay open.

  Run: powershell -ExecutionPolicy Bypass -File scripts\cloudflare-retry.ps1
#>
param([int]$Port = 8780, [int]$Tries = 20, [int]$WaitSeconds = 90)
$cf = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cf) { $cf = @("${env:ProgramFiles(x86)}\cloudflared\cloudflared.exe", "$env:ProgramFiles\cloudflared\cloudflared.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $cf) { throw 'cloudflared is not installed.' }
$out = Join-Path $env:TEMP 'mysociety-cloudflare-link.txt'
if (Test-Path $out) { Remove-Item $out }
$ErrorActionPreference = 'Continue'
for ($i = 1; $i -le $Tries; $i++) {
  Write-Host "Try $i of $Tries..."
  $script:limited = $false
  & $cf tunnel --no-autoupdate --url "http://127.0.0.1:$Port" 2>&1 | ForEach-Object {
    $line = "$_"
    if ($line -match 'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com') {
      Set-Content -Path $out -Value $Matches[0] -Encoding ascii
      Write-Host ''
      Write-Host "  Share this link: $($Matches[0])" -ForegroundColor Green
      Write-Host '  It works while this window stays open. Ctrl+C stops it.'
      Write-Host ''
    } elseif ($line -match 'status 429') {
      $script:limited = $true
      Write-Host "  Cloudflare is limiting new links from this network for now. Trying again in $WaitSeconds seconds." -ForegroundColor Yellow
    } elseif ($line -match 'failed to request quick Tunnel') {
      Write-Host "  This network blocks Cloudflare's tunnel service. A phone hotspot works." -ForegroundColor Yellow
    } elseif ($line -match '\bERR\b') { Write-Host $line -ForegroundColor Yellow }
  }
  if (-not $script:limited) { break }
  Start-Sleep -Seconds $WaitSeconds
}
Write-Host 'The Cloudflare link has stopped.'
