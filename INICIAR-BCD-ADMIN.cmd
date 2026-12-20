@echo off
setlocal
rem v1.0.51 - arranca CerebroNico elevado, que es lo que necesita bcdedit/mountvol.
net session >nul 2>&1
if not "%errorlevel%"=="0" (
  echo Pidiendo permisos de administrador...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
cd /d "%~dp0"
echo Arrancando CerebroNico como administrador...
call "%~dp0iniciar_todo_windows.bat"
endlocal
