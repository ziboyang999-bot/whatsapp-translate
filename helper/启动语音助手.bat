@echo off
chcp 65001 >nul
title WhatsApp Voice Helper - background start
cd /d "%~dp0"
echo ============================================
echo  WhatsApp Voice Helper (background mode)
echo  No black window to keep. Starts on login.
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
for /f "delims=" %%I in ('%PY% -c "import sys;print(sys.executable)"') do set "PYEXE=%%I"
set "PYW=%PYEXE:python.exe=pythonw.exe%"
if not exist "%PYW%" set "PYW=%PYEXE%"
rem Already running? Just make sure autostart is set, then done.
%PY% voice-helper.py --status --quiet >nul 2>nul
if errorlevel 1 goto not_running
call :install_autostart
echo Voice helper is already running in the background.
echo Nothing to keep open. This window will close itself.
timeout /t 3 >nul
exit /b 0
:not_running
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
:have_ffmpeg
%PY% -c "import av, faster_whisper; assert int(av.__version__.split('.')[0]) < 19" >nul 2>nul
if not errorlevel 1 goto pip_ok
echo Installing transcription component faster-whisper (first run only)...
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
call :install_autostart
echo Starting voice helper in the background (no window)...
start "" "%PYW%" "%~dp0voice-helper.py" --background
set /a TRIES=0
:wait_health
%PY% voice-helper.py --status --quiet >nul 2>nul
if not errorlevel 1 goto started
set /a TRIES+=1
if %TRIES% GEQ 30 goto start_failed
timeout /t 1 >nul
goto wait_health
:started
echo.
echo Done. Voice helper is running in the background.
echo You can close this window. It will also start
echo automatically next time you log in to Windows.
echo Log file: helper.log   Stop: double-click the stop bat.
timeout /t 5 >nul
exit /b 0
:start_failed
echo Helper did not respond within 30 seconds.
echo Please check helper.log in this folder, then run this file again.
pause
exit /b 1

:install_autostart
rem Shortcut in the Windows Startup folder -> pythonw, no console window on login
powershell -NoProfile -ExecutionPolicy Bypass -Command "$q=[char]34; $s=(New-Object -ComObject WScript.Shell).CreateShortcut([IO.Path]::Combine([Environment]::GetFolderPath('Startup'),'WhatsApp Voice Helper.lnk')); $s.TargetPath='%PYW%'; $s.Arguments=$q+'%~dp0voice-helper.py'+$q+' --background'; $s.WorkingDirectory='%~dp0'; $s.Save()" >nul 2>nul
goto :eof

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
