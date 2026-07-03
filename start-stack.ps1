# Higgsfield Clone - Stack launcher with dependency health-checks.
# Every service waits for the previous one to be healthy before starting the next.
#
# Usage:
#   ./start-stack.ps1                      # local engine (ComfyUI + gateway + BFF + web)
#   ./start-stack.ps1 -NoGpu               # placeholder engine (BFF + web only, no GPU)
#   ./start-stack.ps1 -MaxCpuPct 70        # tighter CPU cap (default 80%)
#   ./start-stack.ps1 -NoGpu -SkipFrontend # headless / API-only mode
param(
  [switch]$NoGpu,
  [switch]$SkipFrontend,
  [int]$MaxCpuPct = 80,    # % of logical cores to allow (OMP_NUM_THREADS + affinity)
  [int]$NodeMemMB  = 2048, # Max JS heap per process (MB)
  [int]$MaxJobs    = 1     # Concurrent GPU jobs in the BFF semaphore
)

$ErrorActionPreference = 'Stop'
$root  = $PSScriptRoot
$stack = 'E:\Documents\PROYECTOS\AgencIA\generation-stack'

# -- Hardware auto-config ------------------------------------------------------
$logicalCores = (Get-CimInstance Win32_ComputerSystem).NumberOfLogicalProcessors
$cpuThreads   = [int][Math]::Max(1, [Math]::Floor($logicalCores * $MaxCpuPct / 100))
$affinityMask = [int]([Math]::Pow(2, $cpuThreads) - 1)  # e.g. 6 cores -> 0x3F

Write-Host ""
Write-Host "=== Higgsfield Stack ===" -ForegroundColor Green
Write-Host "  Logical cores : $logicalCores  ->  capped at $cpuThreads (${MaxCpuPct}%)" -ForegroundColor DarkGray
Write-Host "  CPU affinity  : 0x$('{0:X}' -f $affinityMask)  (cores 0-$($cpuThreads-1))" -ForegroundColor DarkGray
Write-Host "  Node heap     : ${NodeMemMB} MB per process" -ForegroundColor DarkGray
Write-Host "  Max GPU jobs  : $MaxJobs" -ForegroundColor DarkGray
Write-Host ""

# -- Helpers -------------------------------------------------------------------
function Test-PortListening([int]$port) {
  $null -ne (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

function Wait-Port([int]$port, [string]$name, [int]$timeoutSec = 120) {
  $deadline = (Get-Date).AddSeconds($timeoutSec)
  Write-Host "  Waiting for $name on :${port} ..." -NoNewline
  while ((Get-Date) -lt $deadline) {
    if (Test-PortListening $port) { Write-Host " ready" -ForegroundColor Green; return $true }
    Start-Sleep -Seconds 2
    Write-Host "." -NoNewline
  }
  Write-Host " TIMEOUT" -ForegroundColor Red
  return $false
}

function Set-ProcessLimits([System.Diagnostics.Process]$proc, [string]$name) {
  if ($null -ne $proc -and -not $proc.HasExited) {
    try { $proc.PriorityClass = [System.Diagnostics.ProcessPriorityClass]::BelowNormal } catch {}
    try { $proc.ProcessorAffinity = [IntPtr]$affinityMask } catch {}
    Write-Host "  [limits] $name priority=BelowNormal affinity=0x$('{0:X}' -f $affinityMask)" -ForegroundColor DarkGray
  }
}

function Start-Svc([string]$title, [string]$dir, [string]$cmd) {
  Write-Host "[start] $title" -ForegroundColor Cyan
  $proc = Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$dir'; $cmd" -PassThru
  Start-Sleep -Seconds 1
  Set-ProcessLimits $proc $title
  return $proc
}

# -- 1. ComfyUI :8188 ----------------------------------------------------------
if (-not $NoGpu) {
  if (Test-PortListening 8188) {
    Write-Host "[skip] ComfyUI already on :8188" -ForegroundColor DarkGray
  } else {
    # GTX 1070 / 8 GB VRAM (Pascal) tuning. Flags verified against this ComfyUI
    # build (2026-06): valid VRAM modes are --lowvram|--highvram|--novram|--cpu
    # or DEFAULT (normalvram, smart memory). --medvram/--disable-nan-check do NOT
    # exist here. Default normalvram auto-offloads the T5 to CPU and fits LTX +
    # SDXL on 8 GB. NO --fp16-vae: Pascal is FP32-only (FP16 has no HW accel).
    $comfyCmd = @"
`$env:OMP_NUM_THREADS='$cpuThreads'
.\.venv\Scripts\python.exe main.py ``
  --use-split-cross-attention ``
  --preview-method none ``
  --port 8188
"@
    $null = Start-Svc "ComfyUI :8188" "$stack\ComfyUI" $comfyCmd
    if (-not (Wait-Port 8188 "ComfyUI" 120)) {
      Write-Host "[warn] ComfyUI failed to start - falling back to placeholder engine" -ForegroundColor Yellow
      $NoGpu = $true
    }
  }

  # -- 2. Generation-stack gateway :7900 ----------------------------------------
  if (-not $NoGpu) {
    if (Test-PortListening 7900) {
      Write-Host "[skip] Gateway already on :7900" -ForegroundColor DarkGray
    } else {
      $gwCmd = "`$env:NODE_OPTIONS='--max-old-space-size=$NodeMemMB'; node server.mjs"
      $null = Start-Svc "Gateway :7900" "$stack\gateway" $gwCmd
      if (-not (Wait-Port 7900 "Gateway" 30)) {
        Write-Host "[warn] Gateway failed to start - falling back to placeholder engine" -ForegroundColor Yellow
        $NoGpu = $true
      }
    }
  }
}

# -- 3. BFF :8787 --------------------------------------------------------------
$engine = if ($NoGpu) { 'placeholder' } else { 'local' }

if (Test-PortListening 8787) {
  Write-Host "[skip] BFF already on :8787" -ForegroundColor DarkGray
} else {
  $bffCmd = @"
`$env:GEN_ENGINE='$engine'
`$env:MAX_CONCURRENT_JOBS='$MaxJobs'
`$env:CPU_HIGH_WATERMARK='0.$MaxCpuPct'
`$env:NODE_OPTIONS='--max-old-space-size=$NodeMemMB'
npm run dev
"@
  $null = Start-Svc "BFF :8787 (engine=$engine)" "$root\server" $bffCmd
  if (-not (Wait-Port 8787 "BFF" 30)) {
    Write-Host "[ERROR] BFF failed to start. Check server logs." -ForegroundColor Red
    exit 1
  }
}

# -- 4. Vite web :5175 ---------------------------------------------------------
if (-not $SkipFrontend) {
  if (Test-PortListening 5175) {
    Write-Host "[skip] Web already on :5175" -ForegroundColor DarkGray
  } else {
    $webCmd = "`$env:NODE_OPTIONS='--max-old-space-size=$NodeMemMB'; npm run dev"
    $null = Start-Svc "Web :5175" "$root\web" $webCmd
    if (-not (Wait-Port 5175 "Web" 30)) {
      Write-Host "[warn] Vite dev server slow to start - continue anyway" -ForegroundColor Yellow
    }
  }
}

# -- Summary -------------------------------------------------------------------
Write-Host ""
Write-Host "Stack ready." -ForegroundColor Green
Write-Host "  App       : http://localhost:5175" -ForegroundColor Cyan
Write-Host "  Health    : http://localhost:8787/api/health  (shows live cpuPct)" -ForegroundColor DarkGray
Write-Host "  Engine    : $engine  |  Max jobs: $MaxJobs  |  CPU cap: ${MaxCpuPct}%"   -ForegroundColor DarkGray
Write-Host ""
