# Para o TECAGRO de forma limpa: processos registados em .run\*.pid e
# qualquer processo do projecto que ainda esteja a escutar em 8000 ou 3000.

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$runDir = Join-Path $root ".run"

function Stop-Tree([int]$ProcessId, [string]$Label) {
  if ($ProcessId -le 0) { return }
  $exists = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
  if (-not $exists) { return }
  Write-Host "  [..] A parar $Label (PID $ProcessId)..."
  & taskkill.exe /PID $ProcessId /T /F 2>$null | Out-Null
}

Write-Host "TECAGRO: a parar servicos..." -ForegroundColor Cyan

foreach ($name in @("frontend", "backend")) {
  $pidFile = Join-Path $runDir "$name.pid"
  if (Test-Path $pidFile) {
    $raw = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    $savedPid = 0
    if ([int]::TryParse(("$raw").Trim(), [ref]$savedPid)) {
      Stop-Tree $savedPid $name
    }
    Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
  }
}

# Rede de seguranca: processos do proprio projecto que continuem a escutar nas portas.
foreach ($entry in @(@{ Port = 3000; Match = "next|npm|node" }, @{ Port = 8000; Match = "uvicorn" })) {
  $conns = Get-NetTCPConnection -State Listen -LocalPort $entry.Port -ErrorAction SilentlyContinue
  foreach ($conn in $conns) {
    $ownerPid = [int]$conn.OwningProcess
    if ($ownerPid -le 4) { continue }
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $ownerPid" -ErrorAction SilentlyContinue
    if (-not $proc) { continue }
    $cmd = "$($proc.CommandLine)"
    $inProject = ($cmd -like "*TechAgro*")
    $isService = ($cmd -match $entry.Match) -or ($proc.Name -match "^(node|python|cmd)\.exe$")
    if ($inProject -and $isService) {
      Stop-Tree $ownerPid "porta $($entry.Port)"
    } else {
      Write-Host "  [aviso] Porta $($entry.Port) ocupada por PID $ownerPid ($($proc.Name)) fora do projecto; nao foi tocado." -ForegroundColor Yellow
    }
  }
}

Start-Sleep -Milliseconds 600
foreach ($port in 3000, 8000) {
  if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) {
    Write-Host "  [aviso] A porta $port continua ocupada." -ForegroundColor Yellow
  } else {
    Write-Host "  [ok] Porta $port livre" -ForegroundColor Green
  }
}
Write-Host "TECAGRO parado (a base de dados Docker nao e afectada)."
