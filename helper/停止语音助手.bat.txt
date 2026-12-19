@echo off
chcp 65001 >nul
title Stop WhatsApp Voice Helper
cd /d "%~dp0"
set "PY="
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if defined PY goto run
python -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto run
echo Python not found, nothing to stop.
goto remove_autostart
:run
%PY% voice-helper.py --stop
if not errorlevel 1 goto remove_autostart
rem Fallback for very old helper versions without a shutdown endpoint:
rem kill whatever listens on our port 8765.
for /f "tokens=5" %%P in ('netstat -ano ^| findstr ":8765" ^| findstr LISTENING') do taskkill /PID %%P /F >nul 2>nul
echo Voice helper stopped (fallback).
:remove_autostart
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\WhatsApp Voice Helper.lnk" >nul 2>nul
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "WhatsApp Voice Helper" /f >nul 2>nul
echo Auto-start on login is also removed.
echo To use voice translation again, double-click the start .vbs once (silent, no window).
echo.
pause
