@echo off
chcp 65001 >nul
title Update WhatsApp Translate Extension
cd /d "%~dp0"
echo ============================================
echo  Update WhatsApp Translate Extension
echo  Downloads the latest version and overwrites
echo  the extension folder (old version is backed up).
echo ============================================
set "PY="
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if defined PY goto run
python -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto run
echo Python not found. Please double-click the voice helper bat first
echo (it installs Python), then run this file again.
pause
exit /b 1
:run
%PY% voice-helper.py --update
echo.
pause
