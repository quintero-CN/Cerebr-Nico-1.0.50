@echo off
setlocal
chcp 65001 >nul 2>nul
echo.
echo ============================================================
echo   R21 - PRUEBAS DEL MOTOR DE VIDEO
echo ============================================================
echo.
if not exist "scripts\probar-video-r21.ts" goto :falta

echo [1/2] Criterio puro (pista, guion, voces, marcas, render, verificacion)
echo ------------------------------------------------------------
call npx tsx scripts\probar-video-r21.ts
set P1=%ERRORLEVEL%
echo.
echo [2/2] Sincronia real (renderiza un MP4 y lo mide con ffprobe)
echo ------------------------------------------------------------
echo   Puede tardar unos segundos. Si no hay ffmpeg, va a fallar y esta bien:
          echo   esta prueba necesita ffmpeg de verdad, no simula nada.
call npx tsx scripts\probar-render-r21.ts
set P2=%ERRORLEVEL%

echo.
echo ============================================================
if "%P1%"=="0" (echo   [VERDE] criterio 77/77) else (echo   [ROJO ] criterio - codigo %P1%)
if "%P2%"=="0" (echo   [VERDE] sincronia real) else (echo   [ROJO ] sincronia real - codigo %P2%)
echo ============================================================
echo.
echo   Esto NO reemplaza a npm run validar. Son pruebas del modulo nuevo.
echo   Si las dos dan verde, el motor esta sano en tu maquina.
echo.
goto :fin

:falta
echo   [ERROR] No encuentro scripts\probar-video-r21.ts.
echo           Corre este .cmd desde la raiz de la instalacion.

:fin
echo.
pause
endlocal
