param(
  [string]$Container = "fluency-activator-postgres",
  [string]$Database = "fluency_activator",
  [string]$User = "fluency",
  [string]$OutDir = ".verification"
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$dumpPath = Join-Path $OutDir "fluency-$timestamp.dump"

docker exec $Container pg_dump -U $User -d $Database --format=custom --compress=9 --file=/tmp/fluency_backup.dump
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed" }

docker cp "${Container}:/tmp/fluency_backup.dump" $dumpPath
docker exec $Container pg_restore --list /tmp/fluency_backup.dump | Out-Null
$verifyExit = $LASTEXITCODE
docker exec $Container rm -f /tmp/fluency_backup.dump
if ($verifyExit -ne 0) { throw "pg_restore --list verification failed" }

$hash = (Get-FileHash -Path $dumpPath -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -Path "$dumpPath.sha256" -Value "$hash  $(Split-Path -Leaf $dumpPath)"

Write-Host "Backup verified: $dumpPath (SHA-256: $hash)"
