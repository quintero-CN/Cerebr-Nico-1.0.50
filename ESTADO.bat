@echo off
setlocal
node "%~dp0parche.mjs" --estado "%~1"
set "RC=%ERRORLEVEL%"
echo.
pause
exit /b %RC%
