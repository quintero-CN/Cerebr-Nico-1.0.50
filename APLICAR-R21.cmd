@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>nul
echo.
echo ============================================================
echo   CerebroNico - Parche R21 - MOTOR DE VIDEO AGENTICO
echo ============================================================
echo.

rem --- 1. tiene que estar parado en la raiz de la instalacion ---
if not exist "package.json" goto :nopkg
if not exist "src\engine" goto :nopkg

rem --- 2. verificar que el zip se haya extraido SOBRE la instalacion ---
set FALTAN=0
for %%F in (
  src\engine\video\pista.ts
  src\engine\video\guion.ts
  src\engine\video\voces.ts
  src\engine\video\marcas.ts
  src\engine\video\render.ts
  src\engine\video\verificar.ts
  scripts\video-agente.ts
  scripts\probar-video-r21.ts
  scripts\probar-render-r21.ts
  docs\R21-MOTOR-VIDEO-AGENTICO.md
  guion-ejemplo.txt
) do (
  if not exist "%%F" (
    echo   [FALTA] %%F
    set /a FALTAN+=1
  )
)
if not "%FALTAN%"=="0" goto :malo

echo   [OK] Los 11 archivos nuevos estan en su lugar.
echo.

rem --- 3. herramientas del sistema (aviso, no aborta) ---
where node >nul 2>nul && (echo   [OK] node) || (echo   [AVISO] no encuentro node en el PATH)
where ffmpeg >nul 2>nul && (echo   [OK] ffmpeg) || (echo   [AVISO] no encuentro ffmpeg en el PATH: el render no va a funcionar)
where ffprobe >nul 2>nul && (echo   [OK] ffprobe) || (echo   [AVISO] no encuentro ffprobe: no se puede verificar la salida)

echo.
echo   Nada se sobrescribio: este parche solo agrega archivos.
echo   No modifica server.ts, ni videoGen.ts, ni validar.mjs, ni package.json.
echo.
echo   Siguiente paso obligatorio:
     PROBAR-R21.cmd
     (o a mano:  npx tsx scripts\probar-video-r21.ts)
echo.
echo   Y para hacer un video de verdad:
     npx tsx scripts\video-agente.ts --voces
     npx tsx scripts\video-agente.ts --guion guion-ejemplo.txt --salida salidas\pan.mp4
echo.
goto :fin

:nopkg
echo   [ERROR] Esta carpeta no parece la raiz de CerebroNico.
echo           Tiene que existir package.json y src\engine al lado de este .cmd.
echo           Extrae el ZIP SOBRE la carpeta de instalacion, no en una subcarpeta.
goto :fin

:malo
echo.
echo   [ERROR] Faltan %FALTAN% archivos (arriba).
echo           El ZIP se extrajo en otro lado. Copia el contenido encima de
          echo           C:\Users\nicolas\Downloads\CerebroNico-PC-v1.0.50-BCD-EXTERNOS\
          echo           CerebroNico-PC-v1.0.50-BCD-EXTERNOS\ y volve a correr esto.
goto :fin

:fin
echo ============================================================
echo.
pause
endlocal
