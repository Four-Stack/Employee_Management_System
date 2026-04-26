param(
  [switch]$SkipChecks
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $repoRoot "emps-backend"
$frontendPath = Join-Path $repoRoot "emps-frontend"

if (-not $SkipChecks) {
  if (-not (Test-Path -LiteralPath (Join-Path $backendPath ".env"))) {
    Write-Host "Missing emps-backend/.env. Create it from emps-backend/.env.example first." -ForegroundColor Red
    exit 1
  }

  if (-not (Test-Path -LiteralPath (Join-Path $frontendPath ".env"))) {
    Write-Host "Missing emps-frontend/.env. Create it and set VITE_API_BASE_URL=http://localhost:3000/api." -ForegroundColor Red
    exit 1
  }
}

$backendCommand = "Set-Location -LiteralPath `"$backendPath`"; npm.cmd run dev"
$frontendCommand = "Set-Location -LiteralPath `"$frontendPath`"; npm.cmd run dev"

Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $backendCommand -WindowStyle Normal
Start-Process -FilePath "powershell.exe" -ArgumentList "-NoExit", "-ExecutionPolicy", "Bypass", "-Command", $frontendCommand -WindowStyle Normal

Write-Host "Backend started in a new terminal: http://localhost:3000" -ForegroundColor Green
Write-Host "Frontend started in a new terminal: http://localhost:5173" -ForegroundColor Green
Write-Host "If this is first run, execute migrations from emps-backend: npm run migrate" -ForegroundColor Yellow
