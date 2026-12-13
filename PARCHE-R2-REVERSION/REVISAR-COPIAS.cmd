@echo off
if "%~1"=="" (
 echo Arrastra la carpeta raiz del proyecto sobre este archivo.
 pause
 exit /b 1
)
node "%~dp0revisar-copias.cjs" "%~1"
pause
