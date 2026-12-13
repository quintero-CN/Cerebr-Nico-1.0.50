@echo off
setlocal
echo Cierra CerebroNico y sus servicios antes de continuar.
set /p "RAIZ=Raiz de datos que contiene .cerebro-db (ejemplo C:\Cerebronico): "
if not defined RAIZ goto fin
node "%~dp0scripts\resetear-rutas.mjs" "%RAIZ%"
if errorlevel 1 goto fin
set /p "CONFIRMAR=Escribe RESET para retirar solo los dos registros con respaldo: "
if /i not "%CONFIRMAR%"=="RESET" goto fin
node "%~dp0scripts\resetear-rutas.mjs" "%RAIZ%" --confirmar
:fin
pause
