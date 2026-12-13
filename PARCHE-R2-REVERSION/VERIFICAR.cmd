@echo off
if "%~1"=="" (
  echo Arrastra la carpeta del proyecto sobre este archivo, o pasa su ruta como argumento.
  pause
  exit /b 1
)
node "%~dp0aplicar.cjs" verificar "%~1"
if errorlevel 1 (
  echo No se completo la operacion. Lee el error anterior.
  pause
  exit /b 1
)
pause
