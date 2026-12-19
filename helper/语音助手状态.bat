@echo off
chcp 65001 >nul
title WhatsApp Voice Helper Status
cd /d "%~dp0"
set "PY="
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if defined PY goto run
python -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=python"
if defined PY goto run
echo Python not found. Double-click the start .vbs first (silent, installs Python if needed).
echo.
pause
exit /b 1
:run
%PY% voice-helper.py --status
echo Log file: %~dp0helper.log
echo.
pause
