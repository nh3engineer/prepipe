@echo off
rem Startet PrePipe ueber http://localhost:8765 (noetig fuer die Google-Drive-Anmeldung).
start "" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0PrePipe-Server.ps1"
timeout /t 2 /nobreak >nul
start "" msedge --app=http://localhost:8765/ 2>nul && exit /b
start "" chrome --app=http://localhost:8765/ 2>nul && exit /b
start "" http://localhost:8765/
