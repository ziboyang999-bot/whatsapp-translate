@echo off
rem DFY_SILENT_START - double-clicking this bat relaunches hidden via the .vbs (no console kept).
if not "%~1"=="--hidden" (
  wscript.exe //B //Nologo "%~dp0启动语音助手.vbs"
  exit /b 0
)
cd /d "%~dp0"
call :find_python
if defined PY goto have_python
where winget >nul 2>nul
if errorlevel 1 exit /b 1
winget install -e --id Python.Python.3.12 --silent --disable-interactivity --accept-source-agreements --accept-package-agreements >nul 2>nul
call :refresh_path
call :find_python
if not defined PY exit /b 1
:have_python
for /f "delims=" %%I in ('%PY% -c "import sys;print(sys.executable)"') do set "PYEXE=%%I"
set "PYW=%PYEXE:python.exe=pythonw.exe%"
if not exist "%PYW%" set "PYW=%PYEXE%"
rem Auto-start on login via registry Run key + pythonw: fully silent, no window.
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "WhatsApp Voice Helper" /t REG_SZ /d "\"%PYW%\" \"%~dp0voice-helper.py\" --background" /f >nul 2>nul
del "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\WhatsApp Voice Helper.lnk" >nul 2>nul
%PY% voice-helper.py --status --quiet >nul 2>nul
if not errorlevel 1 exit /b 0
start "" /b "%PYW%" "%~dp0voice-helper.py" --background
set /a TRIES=0
:wait_health
%PY% voice-helper.py --status --quiet >nul 2>nul
if not errorlevel 1 exit /b 0
set /a TRIES+=1
if %TRIES% GEQ 30 exit /b 1
timeout /t 1 /nobreak >nul
goto wait_health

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
