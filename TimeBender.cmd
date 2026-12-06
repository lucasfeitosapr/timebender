@echo off
rem TimeBender launcher (milestone 2, step 06). Double-click, or use the desktop shortcut
rem made by scripts\make-shortcut.ps1. Builds the page if needed, starts the server in
rem this window and opens the browser. Close this window to stop TimeBender.
rem Usage: TimeBender.cmd --vault "C:\path\to\vault" [--port 8765] [--data DIR] [--no-browser]
title TimeBender (close this window to stop)
set "PY=%~dp0backend\.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo TimeBender: backend\.venv not found. See "Run it" in README.md for the first-time setup.
  pause
  exit /b 1
)
cd /d "%~dp0backend"
"%PY%" -m timebender.launch %*
if errorlevel 1 pause
