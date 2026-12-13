@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title Subir CerebroNico 1.0.50 a GitHub

rem ============================================================
rem  SUBIR-A-GITHUB.bat  —  publica el build 1.0.50 en
rem  https://github.com/quintero-CN/Cerebr-Nico-1.0.50
rem
rem  POR QUE NO ES UN "git add dist_electron":
rem    El .gitignore de este proyecto YA ignora dist_electron/,
rem    y ademas CerebroNico.exe pesa 246 MB, por encima del
rem    limite duro de 100 MB por archivo de GitHub. Un commit
rem    de esa carpeta es rechazado (GH001: Large files).
rem    Los binarios van como RELEASE ASSET (hasta 2 GB c/u).
rem
rem  USO:
rem    SUBIR-A-GITHUB.bat check    -> solo diagnostica, no toca nada
rem    SUBIR-A-GITHUB.bat          -> instala lo que falte y publica
rem ============================================================

set "REPO_URL=https://github.com/quintero-CN/Cerebr-Nico-1.0.50.git"
set "REPO_SLUG=quintero-CN/Cerebr-Nico-1.0.50"
set "TAG=v1.0.50"
set "MODO=%~1"

cd /d "%~dp0"

echo.
echo ============================================================
echo   CerebroNico 1.0.50  ->  %REPO_SLUG%
echo   carpeta: %CD%
echo ============================================================
echo.

rem ---------- 1. localizar los binarios REALES ----------
rem Los nombres llevan acento (CerebroNico), asi que se buscan con
rem comodines y se guardan en variables. Nunca se escribe el acento.
set "SETUP="
set "ZIP="
set "CARPETA="
for /f "delims=" %%f in ('dir /b /a-d "dist_electron\*.exe" 2^>nul') do (
  echo %%f | findstr /i "setup" >nul && set "SETUP=dist_electron\%%f"
)
for /f "delims=" %%f in ('dir /b /a-d "dist_electron\*.zip" 2^>nul') do set "ZIP=dist_electron\%%f"
for /f "delims=" %%f in ('dir /b /ad "dist_electron\*1.0.50*" 2^>nul') do set "CARPETA=dist_electron\%%f"

rem ---------- 2. git ----------
where git >nul 2>nul
if errorlevel 1 (
  set "HAY_GIT=0"
  echo [X] git NO esta instalado.
) else (
  set "HAY_GIT=1"
  for /f "delims=" %%v in ('git --version') do echo [OK] %%v
)

rem ---------- 3. gh (GitHub CLI) ----------
where gh >nul 2>nul
if errorlevel 1 (
  set "HAY_GH=0"
  echo [X] gh NO esta instalado.
) else (
  set "HAY_GH=1"
  echo [OK] gh instalado
)

rem ---------- 4. informe de binarios ----------
echo.
echo --- Binarios a publicar como release ---
if defined SETUP  (echo [OK] instalador:  %SETUP%)  else (echo [X] no encontre el Setup .exe)
if defined ZIP    (echo [OK] portable:    %ZIP%)    else (echo [X] no encontre el .zip)
if defined CARPETA (echo [OK] carpeta:     %CARPETA%) else (echo [X] no encontre la carpeta desempaquetada)
echo.

if /i "%MODO%"=="check" goto :fin_check

rem ---------- 5. instalar lo que falte ----------
if "%HAY_GIT%"=="0" (
  echo --- Instalando Git con winget ---
  winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
  echo.
  echo IMPORTANTE: cerra y volve a abrir esta consola para que git
  echo            entre en el PATH, y despues ejecuta este .bat otra vez.
  pause
  exit /b 1
)

if "%HAY_GH%"=="0" (
  echo --- Instalando GitHub CLI con winget ---
  winget install --id GitHub.cli -e --source winget --accept-package-agreements --accept-source-agreements
  echo.
  echo IMPORTANTE: cerra y volve a abrir esta consola y ejecuta otra vez.
  pause
  exit /b 1
)

if not defined SETUP (
  echo [X] Sin instalador no hay release. Abortando.
  pause
  exit /b 1
)

rem ---------- 6. sesion de GitHub ----------
gh auth status >nul 2>nul
if errorlevel 1 (
  echo --- Necesito que inicies sesion en GitHub (una sola vez) ---
  gh auth login --hostname github.com --git-protocol https --web
  gh auth status >nul 2>nul
  if errorlevel 1 (
    echo [X] No se pudo iniciar sesion. Abortando.
    pause
    exit /b 1
  )
)
echo [OK] sesion de GitHub activa
echo.

rem ---------- 7. codigo fuente al repo ----------
echo --- 1/2  Codigo fuente (dist_electron queda fuera: esta ignorado) ---
if not exist ".git" (
  git init
  git branch -M main
)
git remote remove origin >nul 2>nul
git remote add origin "%REPO_URL%"
git add -A
git commit -m "chore(release): CerebroNico 1.0.50 - fuente" 2>nul
git push -u origin main
if errorlevel 1 (
  echo.
  echo [X] El push del codigo fallo. Si el repo ya tiene historia:
  echo     git pull --rebase origin main    y repeti este .bat.
)

rem ---------- 8. binarios como release ----------
echo.
echo --- 2/2  Binarios como RELEASE %TAG% ---
gh release view %TAG% --repo %REPO_SLUG% >nul 2>nul
if errorlevel 1 (
  gh release create %TAG% --repo %REPO_SLUG% --target main ^
     --title "CerebroNico 1.0.50" ^
     --notes "Build 1.0.50: instalador Windows (Setup .exe) y version portable (.zip). El codigo fuente viaja en el arbol; los binarios van aca porque superan el limite de 100 MB por archivo."
) else (
  echo [i] El release %TAG% ya existe: actualizo los archivos.
)

echo Subiendo instalador: %SETUP%
gh release upload %TAG% "%SETUP%" --repo %REPO_SLUG% --clobber
if defined ZIP (
  echo Subiendo portable: %ZIP%
  gh release upload %TAG% "%ZIP%" --repo %REPO_SLUG% --clobber
)

echo.
echo ============================================================
echo   LISTO. Revisa:
echo   https://github.com/%REPO_SLUG%/releases/tag/%TAG%
echo ============================================================
pause
exit /b 0

:fin_check
echo.
echo ============================================================
echo   DIAGNOSTICO (no se modifico nada)
echo   git instalado : %HAY_GIT%
echo   gh  instalado : %HAY_GH%
echo   Ejecuta este archivo SIN el argumento check para publicar.
echo ============================================================
exit /b 0
