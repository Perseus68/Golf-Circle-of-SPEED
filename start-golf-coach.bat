@echo off
rem Runs Circle of Speed on this computer at http://localhost:8080 so it can use Ollama at http://localhost:11434.
rem Needs Python (python.org or the Microsoft Store). Close this window to stop the app.
cd /d "%~dp0"
start "" http://localhost:8080/
where py >nul 2>nul && (py -m http.server 8080 --bind 127.0.0.1) || (python -m http.server 8080 --bind 127.0.0.1)
