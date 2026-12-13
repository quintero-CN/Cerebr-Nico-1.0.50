@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
set "RAIZ=%~dp0"
if exist "%RAIZ%package.json" if exist "%RAIZ%tests\pcerebro1050.test.ts" goto raiz_ok
set "RAIZ=%USERPROFILE%\Downloads\CNpc 1050\CerebroNico-PC-v1.0.50-COMPLETO\"
if exist "%RAIZ%package.json" if exist "%RAIZ%tests\pcerebro1050.test.ts" goto raiz_ok
echo No se encontro la raiz de CerebroNico.
echo Copia este BAT junto a package.json dentro del proyecto y ejecutalo de nuevo.
pause
exit /b 1
:raiz_ok
pushd "%RAIZ%" || exit /b 1
if not exist "node_modules\tsx\dist\cli.mjs" (
 echo Falta el ejecutor tsx instalado en el proyecto. No se instalara nada.
 popd
 pause
 exit /b 1
)
set "SALIDA=%RAIZ%DIAGNOSTICO-PCEREBRO-%RANDOM%-%RANDOM%"
mkdir "%SALIDA%" || goto error
>"%SALIDA%\RESUMEN.txt" echo Diagnostico PCerebro: registro de pruebas, no parche.
>>"%SALIDA%\RESUMEN.txt" echo Fecha: %DATE% %TIME%
node --version >>"%SALIDA%\RESUMEN.txt" 2>&1
echo Este proceso no aplica parches ni instala dependencias.
echo Las pruebas pueden crear archivos temporales o iniciar servicios locales.
echo Deja terminar cada prueba. Si alguna se bloquea, Ctrl+C y conserva lo registrado.
echo.
call :suite pcerebro1050.test.ts
call :suite herramientasPequenasVacio1050.test.ts
call :suite cabeceraModoSinIdiomas1050.test.tsx
call :suite v1661_buclesYReloj.test.ts
if not exist "scripts\validar.mjs" goto sin_validador
echo [5/5] Ejecutando el veredicto completo. Puede tardar.
node "scripts\validar.mjs" >"%SALIDA%\VEREDICTO-COMPLETO.txt" 2>&1
set "RESULTADO=%ERRORLEVEL%"
>>"%SALIDA%\RESUMEN.txt" echo validar.mjs: codigo %RESULTADO%
goto empaquetar
:sin_validador
>>"%SALIDA%\RESUMEN.txt" echo Falta scripts/validar.mjs; no se ejecuto el veredicto completo.
:empaquetar
powershell -NoProfile -Command "Compress-Archive -LiteralPath $env:SALIDA -DestinationPath ($env:SALIDA + '.zip') -Force" >"%SALIDA%\EMPAQUETADO.txt" 2>&1
if errorlevel 1 (
 echo No se pudo crear el ZIP. Los TXT quedaron guardados en la carpeta de diagnostico.
) else (
 echo Listo. El ZIP DIAGNOSTICO-PCEREBRO esta en la raiz del proyecto.
)
echo Revisa los registros antes de compartirlos por si contienen datos privados.
start "" explorer.exe "%RAIZ%"
popd
pause
exit /b 0
:suite
echo Ejecutando %~1 ...
node "node_modules\tsx\dist\cli.mjs" "tests\%~1" >"%SALIDA%\%~1.txt" 2>&1
set "RESULTADO=%ERRORLEVEL%"
>>"%SALIDA%\RESUMEN.txt" echo %~1: codigo %RESULTADO%
exit /b 0
:error
popd
pause
exit /b 1
