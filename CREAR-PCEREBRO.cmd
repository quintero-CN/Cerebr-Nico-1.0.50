@echo off
setlocal
node "%~dp0scripts\crear-pcerebro-nativo.mjs" %*
set "RC=%ERRORLEVEL%"
echo.
pause
exit /b %RC%
