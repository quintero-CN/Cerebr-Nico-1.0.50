@echo off
cd /d "%~dp0"
echo CARPETA: %CD%
findstr /C:"barra-previsualizador" src\components\Header.tsx >nul && echo FUENTE: NUEVA || echo FUENTE: VIEJA
if exist dist\index.html (echo DIST: EXISTE) else (echo DIST: FALTA - ejecuta npm run build)
pause
