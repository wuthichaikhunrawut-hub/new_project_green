<#
.SYNOPSIS
  Launch localhost (Quarkus Backend :8080 + Angular Frontend :4200),
  run GreenSync System Tests, and auto-sync results to Google Sheet.

.EXAMPLE
  .\run-system-test.ps1
  .\run-system-test.ps1 -Role Employee
  .\run-system-test.ps1 -TestEnv deploy -FrontendUrl "https://your-app.vercel.app" -BackendUrl "https://your-api"
#>
param(
  [ValidateSet('local', 'deploy')]
  [string]$TestEnv = 'local',
  [string]$FrontendUrl = 'http://localhost:4200',
  [string]$BackendUrl = 'http://localhost:8080',
  [string]$Role = '',
  [switch]$NoSync
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-HttpReady([string]$Url) {
  try {
    $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
    return ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500)
  } catch {
    return $false
  }
}

if ($TestEnv -eq 'local') {
  # 1. Ensure Quarkus Backend (:8080) is running
  if (-not (Test-HttpReady "$BackendUrl/actuator/health")) {
    Write-Host "Starting Quarkus Backend on $BackendUrl ..." -ForegroundColor Green
    $env:JAVA_HOME = 'C:\Program Files\Java\jdk-25.0.2'
    Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\backend'; `$env:JAVA_HOME='C:\Program Files\Java\jdk-25.0.2'; .\mvnw.cmd quarkus:dev"
    $deadline = (Get-Date).AddSeconds(120)
    while (-not (Test-HttpReady "$BackendUrl/actuator/health")) {
      if ((Get-Date) -gt $deadline) {
        throw "Backend did not become ready at $BackendUrl/actuator/health within 120s."
      }
      Start-Sleep -Seconds 3
    }
    Write-Host "Backend is ready!" -ForegroundColor Green
  } else {
    Write-Host "Backend already running at $BackendUrl" -ForegroundColor DarkGreen
  }

  # 2. Ensure Angular Frontend (:4200) is running
  if (-not (Test-HttpReady $FrontendUrl)) {
    Write-Host "Starting Angular Frontend on $FrontendUrl ..." -ForegroundColor Cyan
    Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root\frontend'; npm start"
    $deadline = (Get-Date).AddSeconds(90)
    while (-not (Test-HttpReady $FrontendUrl)) {
      if ((Get-Date) -gt $deadline) {
        throw "Frontend did not become ready at $FrontendUrl within 90s."
      }
      Start-Sleep -Seconds 3
    }
    Write-Host "Frontend is ready!" -ForegroundColor Cyan
  } else {
    Write-Host "Frontend already running at $FrontendUrl" -ForegroundColor DarkCyan
  }
}

# 3. Run Playwright System Test Suite
$env:TEST_ENV = $TestEnv
$env:SYSTEM_TEST_FRONTEND_URL = $FrontendUrl
$env:SYSTEM_TEST_BACKEND_URL = $BackendUrl
$env:SYNC_GSHEET = if ($NoSync) { '0' } else { '1' }

Set-Location "$root\frontend"
$argsList = @('playwright', 'test', '--config=playwright.system-test.config.ts')
if ($Role -ne '') {
  $argsList += @('--grep', $Role)
}

Write-Host "Running System Tests (env=$TestEnv, sync=$($env:SYNC_GSHEET))..." -ForegroundColor Yellow
& npx @argsList
exit $LASTEXITCODE
