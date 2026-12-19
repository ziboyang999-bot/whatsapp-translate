@echo off
chcp 65001 >nul
title WhatsApp Voice Helper - keep this window open
cd /d "%~dp0"
echo ============================================
echo  WhatsApp Voice Helper
echo  First run installs Python and components.
echo  It may take a few minutes. Do not close.
echo ============================================
call :find_python
if defined PY goto have_python
echo Python not found. Installing Python 3.12 via winget...
where winget >nul 2>nul
if errorlevel 1 goto no_winget
winget install -e --id Python.Python.3.12 --accept-source-agreements --accept-package-agreements
call :refresh_path
call :find_python
if defined PY goto have_python
echo Python was installed but not found yet.
echo Please close this window and double-click this file again.
pause
exit /b 1
:no_winget
echo winget is not available on this PC.
echo Please install Python from https://www.python.org/downloads/
echo Tick "Add python.exe to PATH" during install, then run this file again.
pause
exit /b 1
:have_python
echo Using Python: %PY%
where ffmpeg >nul 2>nul
if not errorlevel 1 goto have_ffmpeg
echo ffmpeg not found. Installing via winget...
where winget >nul 2>nul
if errorlevel 1 goto ffmpeg_warn
winget install -e --id Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
call :refresh_path
where ffmpeg >nul 2>nul
if not errorlevel 1 goto have_ffmpeg
:ffmpeg_warn
echo WARNING: ffmpeg still not found. Voice transcription may fail.
echo If it fails, close this window and run this file again.
:have_ffmpeg
echo Checking transcription component faster-whisper...
%PY% -m ensurepip --upgrade >nul 2>nul
rem Pin compatible versions: PyAV 19 removed metadata_errors that faster-whisper 1.2.1 passes to av.open()
%PY% -m pip install --quiet --upgrade "faster-whisper==1.2.1" "av>=14,<19" "huggingface-hub<1.0"
if errorlevel 1 goto pip_retry
%PY% -c "import av, faster_whisper; assert int(av.__version__.split('.')[0]) < 19, av.__version__" >nul 2>nul
if not errorlevel 1 goto pip_ok
:pip_retry
echo Components incompatible. Force reinstalling pinned versions...
%PY% -m pip install --quiet --force-reinstall "faster-whisper==1.2.1" "av==18.1.1" "huggingface-hub<1.0"
if not errorlevel 1 goto pip_ok
echo Component install failed. Check network and run this file again.
pause
exit /b 1
:pip_ok
echo.
echo Starting helper. Success when you see: voice helper on http://127.0.0.1:8765
echo Keep this window open while using voice translation.
echo.
%PY% voice-helper.py
echo.
echo Helper stopped. Press any key to close.
pause >nul
exit /b 0

:find_python
set "PY="
py -3 -c "import sys" >nul 2>nul
if errorlevel 1 goto try_python
set "PY=py -3"
goto :eof
:try_python
python -c "import sys" >nul 2>nul
if errorlevel 1 goto :eof
set "PY=python"
goto :eof

:refresh_path
set "USERPATH="
set "MACHINEPATH="
for /f "skip=2 tokens=2*" %%A in ('reg query HKCU\Environment /v Path 2^>nul') do set "USERPATH=%%B"
for /f "skip=2 tokens=2*" %%A in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "MACHINEPATH=%%B"
set "PATH=%USERPATH%;%MACHINEPATH%;%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%LOCALAPPDATA%\Microsoft\WinGet\Links;%PATH%"
goto :eof
