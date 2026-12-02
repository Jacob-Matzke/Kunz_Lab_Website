@echo off
REM Double-click to run the Kunz Lab website locally (Windows).
REM Needs Python 3 (https://www.python.org/downloads/ - tick "Add python.exe to PATH").
cd /d "%~dp0backend"
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY where python >nul 2>nul && set PY=python
if not defined PY (
  echo Python 3 was not found. Install it from https://www.python.org/downloads/
  echo and tick "Add python.exe to PATH" during setup, then double-click this file again.
  pause
  exit /b 1
)
%PY% -c "import flask" 2>nul || (
  echo Installing Flask, first run only...
  %PY% -m pip install --user -r requirements.txt || (echo Could not install Flask. & pause & exit /b 1)
)
%PY% app.py
pause
