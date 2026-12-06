param([string]$PgBin = 'C:\Program Files\PostgreSQL\18\bin')
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$testDirectory = Join-Path $projectRoot '.tmp-crud\pgdata'
$testLog = Join-Path $projectRoot '.tmp-crud\postgres.log'
$oldIntegration = $env:CRUD_INTEGRATION
Push-Location $projectRoot
try {
    if (-not (Test-Path (Join-Path $testDirectory 'PG_VERSION'))) {
        & (Join-Path $PgBin 'initdb.exe') -D $testDirectory -U crud_test --auth=trust --encoding=UTF8 --locale=C
        if ($LASTEXITCODE -ne 0) { throw 'Gagal membuat cluster PostgreSQL pengujian.' }
    }
    & (Join-Path $PgBin 'pg_ctl.exe') -D $testDirectory status *> $null
    if ($LASTEXITCODE -eq 0) { throw 'Cluster pengujian sedang berjalan. Hentikan preview sebelum menjalankan tes.' }
    & (Join-Path $PgBin 'pg_ctl.exe') -D $testDirectory -l $testLog -o '-h 127.0.0.1 -p 55439' -w start
    if ($LASTEXITCODE -ne 0) { throw 'Gagal menjalankan cluster pengujian.' }
    try {
        $env:CRUD_INTEGRATION = '1'
        node --test backend/test/items-integration.test.js
        $testExit = $LASTEXITCODE
    } finally {
        & (Join-Path $PgBin 'pg_ctl.exe') -D $testDirectory -m fast -w stop
    }
    if ($testExit -ne 0) { throw 'Pengujian CRUD Master gagal.' }
} finally {
    $env:CRUD_INTEGRATION = $oldIntegration
    Pop-Location
}
