@echo off
setlocal
cd /d "%~dp0"

rem Stop only an existing Pallet Node server bound to the app/emulator ports.
rem This avoids reopening a stale server from an earlier project folder.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$owners = @(Get-NetTCPConnection -LocalPort 4173,4174 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique); foreach ($ownerId in $owners) { $proc = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $ownerId) -ErrorAction SilentlyContinue; if ($proc -and $proc.Name -eq 'node.exe' -and $proc.CommandLine -match 'server\.mjs') { Stop-Process -Id $ownerId -Force -ErrorAction SilentlyContinue } }"
timeout /t 1 /nobreak >nul

set "OLLAMA=%LOCALAPPDATA%\Programs\Ollama\ollama.exe"
curl.exe --fail --silent --output nul http://127.0.0.1:11434/api/tags
if errorlevel 1 (
  if exist "%OLLAMA%" (
    start "Ollama model server" /min "%OLLAMA%" serve
    timeout /t 5 /nobreak >nul
  )
)
start "Pallet local server" /min cmd /c "node server.mjs"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4173"
endlocal
