@echo off
setlocal
cd /d "%~dp0"
echo ============================================================
echo  PLANTILLAS DE VIDEO - transiciones y efectos
echo  Manual: manual-motor\MANUAL-VIDEO-TRANSICIONES-Y-EFECTOS.md
echo ============================================================
echo.
echo [1/6] La suite figura en el ritual (si no, se registra ahora)
if exist "asegurar-registro.mjs" (
  node "asegurar-registro.mjs"
  if errorlevel 1 (
    echo.
    echo AVISO: no pude registrar la suite. El paso 5 va a salir en rojo, y con razon.
    echo.
  )
) else (
  echo   (sin asegurar-registro.mjs: se asume que ya la registraste con APLICAR-MANUAL-VIDEO.cmd)
)
echo.
echo [2/6] El CHANGELOG empieza por la version (lo exige derivaDocumental)
if exist "reparar-changelog.mjs" (
  node "reparar-changelog.mjs"
  if errorlevel 1 goto rojo_changelog
) else (
  echo   (sin reparar-changelog.mjs: salteado)
)
echo.
echo [3/6] Comprobador de tipos
call npx tsc --noEmit
if errorlevel 1 goto rojo
echo.
echo [4/6] Las 17 plantillas contra el motor real (transiciones, efectos y estilos)
call npx tsx tests/plantillasVideo.test.ts
if errorlevel 1 goto rojo
echo.
echo [5/6] Censo de suites: ninguna huerfana, ninguna fantasma
call npx tsx tests/censoSuites.test.mjs
if errorlevel 1 goto rojo
echo.
echo [6/6] Validacion integrada (disco y ritual, en las dos direcciones)
call npx tsx tests/validacionIntegradaR11.test.ts
if errorlevel 1 goto rojo
echo.
echo VERDE: las plantillas del manual se pueden usar tal como estan escritas.
pause
exit /b 0
:rojo_changelog
echo.
echo ROJO: el CHANGELOG no empieza por "## v". No lo arreglo a ciegas:
echo revisa que la primera linea sea la version vigente y volve a correr esto.
pause
exit /b 1
:rojo
echo.
echo ROJO: no se da por bueno. Copia esta salida completa.
pause
exit /b 1
