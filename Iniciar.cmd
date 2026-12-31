@echo off
setlocal
pushd "%~dp0" || exit /b 1
set "PY=py -3"
py -3 -V >nul 2>&1
if errorlevel 1 set "PY=python"
set "LOCALPY=.venv\Scripts\python.exe"
set "CHECK=import sys,openpyxl;from pathlib import Path;sys.exit(sys.version_info[:2] < (3,11) or openpyxl.__version__ != Path('requirements.txt').read_text().strip().split('==')[1])"
if exist "%LOCALPY%" (
  "%LOCALPY%" -c "%CHECK%" >nul 2>&1
  if not errorlevel 1 goto local
)
%PY% -c "%CHECK%" >nul 2>&1
if not errorlevel 1 goto abrir
%PY% -c "import sys;sys.exit(sys.version_info[:2] < (3,11))" || goto erro
%PY% -m venv .venv || goto erro
"%LOCALPY%" -m pip install -r requirements.txt || goto erro
:local
set "PY=%LOCALPY%"
:abrir
%PY% app.py --abrir || goto erro
popd
exit /b 0
:erro
echo Confira o Python 3.11 a 3.14, a internet para a primeira instalacao e a porta 5000.
pause
popd
exit /b 1
