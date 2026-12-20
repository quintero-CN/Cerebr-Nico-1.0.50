@echo off
setlocal
cd /d "%~dp0"
set "PY=%~dp0runtime\python-embed\python.exe"
if not exist "%PY%" set "PY=python"
echo Verificando lista blanca BCD y regla de unidades externas...
echo.
"%PY%" "%~dp0scripts\verificar-bcd-externos.py"
echo.
pause
endlocal
