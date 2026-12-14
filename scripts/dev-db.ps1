# Manages a project-local PostgreSQL cluster (port 5433) so no existing server is touched.
# Usage: .\scripts\dev-db.ps1 init | start | stop | status
param(
  [ValidateSet('init', 'start', 'stop', 'status')] [string]$Action = 'start',
  [string]$PgBin = 'C:\Program Files\PostgreSQL\19\bin'
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$data = Join-Path $root '.pgdata'
$envFile = Join-Path $root 'backend\.env'

function New-Secret { -join ((1..48) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) }) }

function Start-Cluster {
  & "$PgBin\pg_isready.exe" -h localhost -p 5433 *> $null
  if ($LASTEXITCODE -eq 0) { 'Already running on 5433'; return }
  # -Wait would also wait for the server process itself, so poll for readiness instead.
  Start-Process "$PgBin\pg_ctl.exe" -WindowStyle Hidden -ArgumentList "-D `"$data`" -o `"-p 5433`" -l `"$data\server.log`" start"
  foreach ($i in 1..120) {
    Start-Sleep -Seconds 1
    & "$PgBin\pg_isready.exe" -h localhost -p 5433 *> $null
    if ($LASTEXITCODE -eq 0) { 'Ready on 5433'; return }
  }
  throw "PostgreSQL did not start; see $data\server.log"
}

switch ($Action) {
  'init' {
    if (Test-Path $data) { throw "$data already exists" }
    if (Test-Path $envFile) { throw "$envFile already exists; remove it or set DATABASE_URL yourself" }
    $password = New-Secret
    $pwFile = Join-Path $env:TEMP "pe-pw-$PID.txt"
    Set-Content -Path $pwFile -Value $password -Encoding ascii
    try { & "$PgBin\initdb.exe" -D $data -U estima --pwfile=$pwFile -A scram-sha-256 -E UTF8 --locale=C | Out-Null }
    finally { Remove-Item $pwFile }
    Set-Content -Path $envFile -Encoding ascii -Value @(
      "DATABASE_URL=postgresql://estima:$password@localhost:5433/project_estima?schema=public"
      "TEST_DATABASE_URL=postgresql://estima:$password@localhost:5433/project_estima_test?schema=public"
      "JWT_ACCESS_SECRET=$(New-Secret)"
      "JWT_ACCESS_TTL=15m"
      "REFRESH_TTL_DAYS=7"
      "PORT=4000"
      "CORS_ORIGIN=http://localhost:3000"
      "APP_URL=http://localhost:3000"
      "SEED_PASSWORD=Demo-$((New-Secret).Substring(0, 10))!"
      "SMTP_URL="
      "MAIL_FROM=no-reply@projectestima.local"
    )
    Start-Cluster
    'Cluster created; backend\.env written.'
  }
  'start' { Start-Cluster }
  'stop' { & "$PgBin\pg_ctl.exe" -D $data stop }
  'status' { & "$PgBin\pg_ctl.exe" -D $data status }
}
