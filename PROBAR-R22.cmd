@echo off
setlocal
chcp 65001 >nul 2>nul
echo.
echo ============================================================
echo   R22 - LAS CINCO PRUEBAS DEL MOTOR DE VIDEO Y AUDIO
echo   Necesita ffmpeg/ffprobe en el PATH para las dos de render.
echo   La 5a prueba verifica el cableado NATIVO en el motor (pack «video»).
echo ============================================================
echo.
set "DEST=%~dp1"

echo --- [1/5] criterio R21 (77, sin ffmpeg) ---
call npx tsx "%DEST%scripts\probar-video-r21.ts"
if errorlevel 1 goto :fallo
echo --- [2/5] criterio R22 (150, sin ffmpeg) ---
call npx tsx "%DEST%scripts\probar-video-r22.ts"
if errorlevel 1 goto :fallo
echo --- [3/5] sincronia R21 (10, ffmpeg real) ---
call npx tsx "%DEST%scripts\probar-render-r21.ts"
if errorlevel 1 goto :fallo
echo --- [4/5] mundo real R22 (28, ffmpeg real) ---
call npx tsx "%DEST%scripts\probar-render-r22.ts"
if errorlevel 1 goto :fallo
echo --- [5/5] cableado NATIVO en el motor (77, sin ffmpeg) ---
call npx tsx "%DEST%tests\videoNativo.test.ts"
if errorlevel 1 goto :fallo
echo.
echo  TODO VERDE: 77 + 150 + 10 + 28 + 77 = 342 comprobaciones.
pause & exit /b 0
:fallo
echo.
echo  HUBO FALLOS: no apliques el parche (o revisá el ffmpeg) hasta que esto salga verde.
pause & exit /b 1
