param(
    [switch]$Fast,
    [switch]$Build
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot 'backend'
$FrontendDir = Join-Path $RepoRoot 'repairradar-frontend'

$VenvPython = Join-Path $BackendDir 'venv\Scripts\python.exe'
$PythonExe = if (Test-Path $VenvPython) { $VenvPython } else { 'python' }

Write-Host '=== WAPOL / Yonko Verification Harness ===' -ForegroundColor Cyan

# 1. Backend checks
Push-Location $BackendDir
try {
    Write-Host '[1/4] Django system check...' -ForegroundColor Yellow
    & $PythonExe manage.py check --settings=config.settings.test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($Fast) {
        Write-Host '[2/4] Backend security & NLP smoke tests...' -ForegroundColor Yellow
        & $PythonExe manage.py test tests.test_security_audit tests.test_nlp_pipeline --settings=config.settings.test -v 2
    } else {
        Write-Host '[2/4] Backend full test suite...' -ForegroundColor Yellow
        & $PythonExe manage.py test tests --settings=config.settings.test -v 2
    }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
finally {
    Pop-Location
}

# 2. Frontend checks
Push-Location $FrontendDir
try {
    Write-Host '[3/4] Frontend TypeScript check...' -ForegroundColor Yellow
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($Fast) {
        Write-Host '[4/4] Frontend API client smoke tests...' -ForegroundColor Yellow
        npx vitest run src/test/apiClient.test.ts --pool=vmThreads --fileParallelism=false --testTimeout=15000
    } else {
        Write-Host '[4/4] Frontend full Vitest suite...' -ForegroundColor Yellow
        npm test -- --pool=vmThreads --fileParallelism=false --testTimeout=15000
    }
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($Build) {
        Write-Host '[Build] Building Admin and Field bundles...' -ForegroundColor Yellow
        npm run build:admin
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        npm run build:field
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
}
finally {
    Pop-Location
}

Write-Host '=== All verification checks passed ===' -ForegroundColor Green
