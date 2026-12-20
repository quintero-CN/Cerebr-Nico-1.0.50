@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>nul
echo.
echo ============================================================
echo   CerebroNico - PARCHE R22 (MOTOR DE VIDEO Y AUDIO)
echo   Copia archivos NUEVOS; respalda el render.ts de R21.
echo   No toca server.ts, videoGen.ts, validar.mjs, package.json.
echo ============================================================
echo.

set "DEST=%~dp1"
if "%DEST:~-1%"=="\" set "DEST=%DEST:~0,-1%"

if not exist "%DEST%\src\engine\video" (
  echo  [ERROR] No veo src\engine\video al lado de este .cmd.
  echo          Copiá APLICAR-R22.cmd a la raiz de CerebroNico-PC y volvé.
  pause & exit /b 1
)

if exist "%DEST%\src\engine\video\render.ts" (
  if not exist "%DEST%\src\engine\video\render.ts.r21.bak" (
    copy /y "%DEST%\src\engine\video\render.ts" "%DEST%\src\engine\video\render.ts.r21.bak" >nul
    echo  [OK] render.ts de R21 respaldado como render.ts.r21.bak
  )
)

set "NUEVOS=0"
for %%F in (
  "src\engine\video\transiciones.ts" "src\engine\video\audiofx.ts"
  "src\engine\video\efectos.ts" "src\engine\video\formatos.ts"
  "src\engine\video\edicion.ts" "src\engine\video\proyecto.ts"
  "src\engine\video\analisis.ts" "src\engine\video\subtitulos.ts"
  "src\engine\video\hash-puro.ts" "src\engine\video\render.ts"
  "scripts\video-mundo.ts" "scripts\video-herramientas.ts"
  "scripts\probar-video-r22.ts" "scripts\probar-render-r22.ts"
  "docs\INTEGRACION-R22.md" "docs\R22-MOTOR-VIDEO-AGENTICO.md"
  "docs\herramientas-manifiesto.json" "ejemplos\args-render-completo.json"
) do (
  if exist "%%F" (
    for %%D in ("%%~F") do echo  [OK] %%~F
    xcopy /y /i "%%F" "%DEST%\%%~F" >nul 2>nul || (mkdir "%DEST%\%%~pF" 2>nul & copy /y "%%~F" "%DEST%\%%~F" >nul)
    set /a NUEVOS+=1
  ) else echo  [FALTA] %%~F en el parche ^(no debería pasar^)
)

echo.
echo  Archivos aplicados: !NUEVOS!
echo  Verificar: PROBAR-R22.cmd   ^|   Uso del agente: docs\INTEGRACION-R22.md
echo.
pause
