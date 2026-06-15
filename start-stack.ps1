# Launches the full Higgsfield clone stack in separate windows.
# Usage:  ./start-stack.ps1            (uses local generation-stack gateway)
#         ./start-stack.ps1 -NoGpu     (placeholder engine, no ComfyUI needed)
param([switch]$NoGpu)

$ErrorActionPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$stack = 'E:\Documents\PROYECTOS\AgencIA\generation-stack'

function Test-Port($p) {
  return (Test-NetConnection -ComputerName localhost -Port $p -WarningAction SilentlyContinue -InformationLevel Quiet)
}

function Start-In($title, $dir, $cmd) {
  Write-Host "[start] $title" -ForegroundColor Cyan
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$dir'; $cmd"
}

if (-not $NoGpu) {
  if (-not (Test-Port 8188)) {
    Start-In 'ComfyUI :8188' "$stack\ComfyUI" ".\.venv\Scripts\python.exe main.py --lowvram --use-split-cross-attention --reserve-vram 0.5 --port 8188"
    Start-Sleep -Seconds 4
  } else { Write-Host "[skip] ComfyUI already on :8188" -ForegroundColor DarkGray }

  if (-not (Test-Port 7900)) {
    Start-In 'Gateway :7900' "$stack\gateway" "node server.mjs"
    Start-Sleep -Seconds 2
  } else { Write-Host "[skip] Gateway already on :7900" -ForegroundColor DarkGray }
}

# Set engine for the BFF window
$engine = if ($NoGpu) { 'placeholder' } else { 'local' }
Start-In "BFF :8787 (engine=$engine)" "$root\server" "`$env:GEN_ENGINE='$engine'; npm run dev"
Start-Sleep -Seconds 1
Start-In 'Web :5173' "$root\web" "npm run dev"

Write-Host "`nAll set. Open http://localhost:5173" -ForegroundColor Green
