# Compressed pg_dump of DATABASE_URL with simple retention. Schedule it daily (Task Scheduler / cron).
# Restore into an EMPTY database: pg_restore --no-owner -d <target-url> <file>
param(
  [string]$OutDir = (Join-Path (Split-Path $PSScriptRoot -Parent) 'backups'),
  [int]$KeepDays = 30,
  [string]$PgBin = 'C:\Program Files\PostgreSQL\19\bin'
)
$ErrorActionPreference = 'Stop'
$url = $env:DATABASE_URL
if (-not $url) {
  $envFile = Join-Path (Split-Path $PSScriptRoot -Parent) 'backend\.env'
  $url = ((Get-Content $envFile | Where-Object { $_ -like 'DATABASE_URL=*' }) -replace '^DATABASE_URL=', '')
}
# pg_dump does not understand Prisma's ?schema= parameter.
$url = $url -replace '\?.*$', ''
New-Item -ItemType Directory -Force $OutDir | Out-Null
$file = Join-Path $OutDir ("estima-{0:yyyyMMdd-HHmmss}.dump" -f (Get-Date))
& "$PgBin\pg_dump.exe" --format=custom --file=$file --dbname=$url
if ($LASTEXITCODE -ne 0) { throw 'Backup failed' }
Get-ChildItem $OutDir -Filter 'estima-*.dump' | Where-Object LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) | Remove-Item
"Written $file"
