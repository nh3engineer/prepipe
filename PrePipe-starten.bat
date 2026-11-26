@echo off
rem Startet PrePipe als eigenes App-Fenster (Microsoft Edge, sonst Chrome, sonst Standardbrowser).
set "APP=%~dp0dist\PrePipe.html"
if not exist "%APP%" set "APP=%~dp0PrePipe.html"
set "URL=file:///%APP:\=/%"
set "URL=%URL: =%%20%"
start "" msedge --app="%URL%" 2>nul && exit /b
start "" chrome --app="%URL%" 2>nul && exit /b
start "" "%APP%"
