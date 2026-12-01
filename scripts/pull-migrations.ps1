# Pull the live project's migrations into supabase/migrations/ over HTTPS (Supabase Management API).
# Use this where outgoing Postgres ports (5432, 6543) are blocked, so `supabase migration fetch` can't connect.
#
# Needs in .env (git-ignored):
#   SUPABASE_PROJECT_REF=tjmgdptsiqpuqwwncklt
#   SUPABASE_ACCESS_TOKEN=sbp_...   (supabase.com > Account > Access Tokens; read access is enough)
#
# Run from the repo folder:  powershell -ExecutionPolicy Bypass -File scripts\pull-migrations.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
if (-not (Test-Path $envFile)) { throw 'No .env file in the repo folder.' }
$cfg = @{}
Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)=(.*)$' } | ForEach-Object { $cfg[$Matches[1]] = $Matches[2].Trim() }
if (-not $cfg.SUPABASE_PROJECT_REF) { throw 'SUPABASE_PROJECT_REF is missing from .env.' }
if (-not $cfg.SUPABASE_ACCESS_TOKEN) { throw 'SUPABASE_ACCESS_TOKEN is missing from .env. Create one at supabase.com > Account > Access Tokens.' }

$body = @{ query = 'select version, name, statements, md5(array_to_string(statements, E''\n'')) as md5 from supabase_migrations.schema_migrations order by version' } | ConvertTo-Json
$rows = Invoke-RestMethod -Method Post -Uri "https://api.supabase.com/v1/projects/$($cfg.SUPABASE_PROJECT_REF)/database/query" `
  -Headers @{ Authorization = "Bearer $($cfg.SUPABASE_ACCESS_TOKEN)" } -ContentType 'application/json' -Body $body

$dir = Join-Path $root 'supabase\migrations'
New-Item -ItemType Directory -Force $dir | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)   # no byte-order mark
foreach ($r in $rows) {
  $sql = ($r.statements -join "`n")
  $file = Join-Path $dir ("{0}_{1}.sql" -f $r.version, $r.name)
  [System.IO.File]::WriteAllText($file, $sql + "`n", $utf8)
  # Check the file holds exactly what the database has (same fingerprint as the database computed)
  $md5 = [System.BitConverter]::ToString([System.Security.Cryptography.MD5]::Create().ComputeHash($utf8.GetBytes($sql))).Replace('-', '').ToLower()
  '{0}  {1}  {2}' -f ($(if ($md5 -eq $r.md5) { 'ok  ' } else { 'DIFF' })), $r.version, $r.name
}
"Wrote $($rows.Count) migration(s) to supabase\migrations\"
