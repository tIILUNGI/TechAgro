param(
  [switch]$Dev,
  [switch]$SkipDb
)

# Arranca o TECAGRO de forma fiável:
#   1. Base de dados PostGIS (Docker, porta 5433) se não estiver a escutar
#   2. Backend FastAPI (uvicorn em 127.0.0.1:8000, processo oculto)
#   3. Frontend Next.js (npm run start se existir build; senao npm run dev)
# Logs e PIDs ficam em .run/ na raiz do projecto.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$runDir = Join-Path $root ".run"
New-Item -ItemType Directory -Force -Path $runDir | Out-Null

function Test-Port([int]$Port) {
  return [bool](Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue)
}

function Test-Url([string]$Url) {
  try {
    $r = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 3
    return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500)
  } catch {
    return $false
  }
}

function Wait-For([scriptblock]$Check, [int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    if (& $Check) { return $true }
    Start-Sleep -Milliseconds 700
  }
  return $false
}

Write-Host "TECAGRO: a verificar servicos..." -ForegroundColor Cyan

# 1. Base de dados
if (-not $SkipDb) {
  if (Test-Port 5433) {
    Write-Host "  [ok] Base de dados a escutar em 127.0.0.1:5433" -ForegroundColor Green
  } else {
    Write-Host "  [..] Base de dados parada; a arrancar contentor Docker (db)..." -ForegroundColor Yellow
    $docker = Get-Command docker -ErrorAction SilentlyContinue
    if (-not $docker) {
      Write-Host "  [erro] Docker nao encontrado e a base de dados nao esta a escutar na porta 5433." -ForegroundColor Red
      exit 1
    }
    Push-Location $root
    try { docker compose up -d db | Out-Host } finally { Pop-Location }
    if (-not (Wait-For { Test-Port 5433 } 45)) {
      Write-Host "  [erro] A base de dados nao ficou pronta em 45s. Veja 'docker logs tecagro-db'." -ForegroundColor Red
      exit 1
    }
    Write-Host "  [ok] Base de dados pronta" -ForegroundColor Green
  }
}

# 2. Backend
if (Test-Port 8000) {
  if (Test-Url "http://127.0.0.1:8000/api/v1/health") {
    Write-Host "  [ok] Backend ja responde em http://127.0.0.1:8000" -ForegroundColor Green
  } else {
    Write-Host "  [aviso] Porta 8000 ocupada mas /api/v1/health nao responde. Use scripts\stop-tecagro.ps1 e tente de novo." -ForegroundColor Yellow
  }
} else {
  $backendDir = Join-Path $root "backend"
  $python = Join-Path $backendDir ".venv\Scripts\python.exe"
  if (-not (Test-Path $python)) {
    Write-Host "  [erro] Python do venv nao encontrado em $python" -ForegroundColor Red
    exit 1
  }
  $outLog = Join-Path $runDir "backend.out.log"
  $errLog = Join-Path $runDir "backend.err.log"
  $proc = Start-Process -FilePath $python `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $backendDir -WindowStyle Hidden `
    -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
  Set-Content -Path (Join-Path $runDir "backend.pid") -Value $proc.Id -Encoding ASCII
  if (-not (Wait-For { Test-Url "http://127.0.0.1:8000/api/v1/health" } 40)) {
    Write-Host "  [erro] Backend nao respondeu em 40s. Ultimas linhas de .run\backend.err.log:" -ForegroundColor Red
    if (Test-Path $errLog) { Get-Content $errLog -Tail 20 | Out-Host }
    exit 1
  }
  Write-Host "  [ok] Backend iniciado (PID $($proc.Id)) em http://127.0.0.1:8000" -ForegroundColor Green
}

# 3. Frontend
if (Test-Port 3000) {
  Write-Host "  [ok] Frontend ja a escutar em http://localhost:3000" -ForegroundColor Green
} else {
  $webDir = Join-Path $root "apps\web"
  $hasBuild = Test-Path (Join-Path $webDir ".next\BUILD_ID")
  $script = if ($Dev -or -not $hasBuild) { "dev" } else { "start" }
  $outLog = Join-Path $runDir "frontend.out.log"
  $errLog = Join-Path $runDir "frontend.err.log"
  # cmd /c com redireccionamento garante que stdout e stderr ficam no mesmo par de logs.
  $cmdLine = "npm run $script >> `"$outLog`" 2>> `"$errLog`""
  $proc = Start-Process -FilePath "cmd.exe" -ArgumentList "/c", $cmdLine `
    -WorkingDirectory $webDir -WindowStyle Hidden -PassThru
  Set-Content -Path (Join-Path $runDir "frontend.pid") -Value $proc.Id -Encoding ASCII
  if (-not (Wait-For { Test-Url "http://localhost:3000/" } 90)) {
    Write-Host "  [erro] Frontend nao respondeu em 90s. Ultimas linhas de .run\frontend.err.log:" -ForegroundColor Red
    if (Test-Path $errLog) { Get-Content $errLog -Tail 25 | Out-Host }
    exit 1
  }
  Write-Host "  [ok] Frontend iniciado (npm run $script, PID $($proc.Id)) em http://localhost:3000" -ForegroundColor Green
}

Write-Host ""
Write-Host "TECAGRO operacional:" -ForegroundColor Cyan
Write-Host "  App:     http://localhost:3000"
Write-Host "  API:     http://127.0.0.1:8000/api/v1/health"
Write-Host "  Logs:    .run\backend.err.log e .run\frontend.err.log"
Write-Host "  Parar:   powershell -ExecutionPolicy Bypass -File scripts\stop-tecagro.ps1"
