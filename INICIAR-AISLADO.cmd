@echo off
setlocal
echo Este lanzador inicia el servidor; no abre el navegador automaticamente.
echo Cierra antes cualquier servidor CerebroNico que use los mismos puertos.
set /p "RAIZ=Carpeta de datos aislados fuera de la instalacion (ejemplo C:\Cerebronico-Aislado): "
if not defined RAIZ (
  echo No ingresaste una carpeta: no se inicio el entorno aislado.
  goto fin
)
node "%~dp0scripts\iniciar-aislado.mjs" "%RAIZ%"
:fin
pause
