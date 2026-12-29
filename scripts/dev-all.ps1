<#
.SYNOPSIS
    One-click starter for all 4 OneRemo local services on Windows:
      1. [WEB]    Next.js Frontend     (http://localhost:3000)
      2. [API]    FastAPI Backend      (http://127.0.0.1:8000)
      3. [ARQ]    Python ARQ AI Worker (queue: arq:oneremo-ai)
      4. [RENDER] Node Remotion Worker (BullMQ + Fast Still Critic :8010)

.EXAMPLE
    pnpm dev:all
    powershell -NoProfile -ExecutionPolicy Bypass -File scripts/dev-all.ps1
#>

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

Write-Host ""
Write-Host "============================================================" -ForegroundColor DarkGray
Write-Host "  OneRemo Dev Orchestrator (4 Services)" -ForegroundColor Yellow
Write-Host "  WEB    -> http://localhost:3000" -ForegroundColor Cyan
Write-Host "  API    -> http://127.0.0.1:8000/docs" -ForegroundColor Green
Write-Host "  ARQ    -> queue arq:oneremo-ai (heartbeat + 3-pass AI)" -ForegroundColor Magenta
Write-Host "  RENDER -> BullMQ remotion-render + Still Critic :8010" -ForegroundColor Blue
Write-Host "  Press Ctrl+C to stop all services cleanly." -ForegroundColor DarkGray
Write-Host "============================================================" -ForegroundColor DarkGray
Write-Host ""

$env:PYTHONIOENCODING = "utf-8"
$env:PYTHONUNBUFFERED = "1"

$services = @(
    @{
        Name  = "API"
        Color = "Green"
        Cmd   = "uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"
    },
    @{
        Name  = "ARQ"
        Color = "Magenta"
        Cmd   = "uv run --directory apps/api arq app.workers.ai_worker.WorkerSettings"
    },
    @{
        Name  = "RENDER"
        Color = "Blue"
        Cmd   = "pnpm --filter @oneremo/render-worker dev"
    },
    @{
        Name  = "WEB"
        Color = "Cyan"
        Cmd   = "pnpm --filter @oneremo/web dev"
    }
)

$logDir = Join-Path $RepoRoot ".dev-logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$procs = @()
$readers = @()

try {
    foreach ($svc in $services) {
        $stdoutFile = Join-Path $logDir "$($svc.Name.ToLower()).out.log"
        $stderrFile = Join-Path $logDir "$($svc.Name.ToLower()).err.log"
        "" | Set-Content -Path $stdoutFile -Encoding utf8
        "" | Set-Content -Path $stderrFile -Encoding utf8

        Write-Host "[LAUNCHER] Starting [$($svc.Name)] -> $($svc.Cmd)" -ForegroundColor $svc.Color

        $p = Start-Process -FilePath "cmd.exe" `
            -ArgumentList "/c", $svc.Cmd `
            -WorkingDirectory $RepoRoot `
            -RedirectStandardOutput $stdoutFile `
            -RedirectStandardError $stderrFile `
            -PassThru `
            -WindowStyle Hidden

        $procs += @{
            Name       = $svc.Name
            Color      = $svc.Color
            Process    = $p
            OutPath    = $stdoutFile
            ErrPath    = $stderrFile
            OutOffset  = 0L
            ErrOffset  = 0L
            ExitedNote = $false
        }
    }

    Write-Host "[LAUNCHER] All 4 services spawned. Streaming logs (Ctrl+C to stop)..." -ForegroundColor Yellow
    Write-Host ""

    while ($true) {
        $anyAlive = $false
        foreach ($entry in $procs) {
            if (-not $entry.Process.HasExited) {
                $anyAlive = $true
            } elseif (-not $entry.ExitedNote) {
                Write-Host "[$($entry.Name)] EXITED with code $($entry.Process.ExitCode)" -ForegroundColor Red
                $entry.ExitedNote = $true
            }

            foreach ($pair in @(
                @{ Path = $entry.OutPath; Key = "OutOffset"; IsErr = $false },
                @{ Path = $entry.ErrPath; Key = "ErrOffset"; IsErr = $true }
            )) {
                $path = $pair.Path
                if (Test-Path $path) {
                    $fs = [System.IO.File]::Open($path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
                    try {
                        if ($fs.Length -gt $entry[$pair.Key]) {
                            $fs.Seek($entry[$pair.Key], [System.IO.SeekOrigin]::Begin) | Out-Null
                            $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8)
                            $chunk = $sr.ReadToEnd()
                            $entry[$pair.Key] = $fs.Position
                            if ($chunk) {
                                foreach ($line in ($chunk -split "`r?`n")) {
                                    if ($line.Trim().Length -gt 0) {
                                        $prefix = "[$($entry.Name.PadRight(6))]"
                                        if ($pair.IsErr -and $line -match "(?i)(error|traceback|exception|failed)") {
                                            Write-Host "$prefix $line" -ForegroundColor Red
                                        } else {
                                            Write-Host "$prefix $line" -ForegroundColor $entry.Color
                                        }
                                    }
                                }
                            }
                        }
                    } finally {
                        $fs.Dispose()
                    }
                }
            }
        }

        if (-not $anyAlive) {
            Write-Host "[LAUNCHER] All services exited." -ForegroundColor Yellow
            break
        }
        Start-Sleep -Milliseconds 250
    }
} finally {
    Write-Host ""
    Write-Host "[LAUNCHER] Shutting down all OneRemo services..." -ForegroundColor Yellow
    foreach ($entry in $procs) {
        if ($entry.Process -and -not $entry.Process.HasExited) {
            # Kill full process tree on Windows so uvicorn/node/arq child processes don't linger
            & taskkill /PID $entry.Process.Id /T /F 2>$null | Out-Null
            Write-Host "[LAUNCHER] Stopped [$($entry.Name)] (PID $($entry.Process.Id))" -ForegroundColor DarkGray
        }
    }
}
