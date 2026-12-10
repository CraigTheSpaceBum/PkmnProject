@echo off
setlocal
cd /d "%~dp0"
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
