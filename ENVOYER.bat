@echo off
cd /d "%~dp0"
echo.
echo ============================================================
echo   ENVOYER LE JEU EN LIGNE - double-clique, c'est tout
echo   Pas d'historique : le dossier .git ne grossit plus.
echo ============================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
  echo Git n'est pas trouve sur cet ordinateur.
  pause
  exit /b 1
)

echo [1/4] Mise a jour de la liste des fichiers : videos, images, etc.
powershell -NoProfile -ExecutionPolicy Bypass -File make-manifest.ps1
if errorlevel 1 (
  echo     Le script PowerShell a echoue, j'essaie avec PHP...
  if exist "C:\xampp\php\php.exe" ( "C:\xampp\php\php.exe" assets.php >nul ) else ( echo     PHP de XAMPP introuvable. )
)

echo.
echo [2/4] Verification : fichiers trop gros pour GitHub, plus de 95 Mo
powershell -NoProfile -Command "Get-ChildItem -Recurse -File -Force | Where-Object { $_.Length -gt 95MB -and $_.FullName -notmatch '\\.git\\' } | ForEach-Object { '   TROP GROS : ' + $_.FullName }"

echo.
echo [3/4] Preparation : une seule version du jeu, sans historique
rem plus rien n'est ignore + l'ancien petit programme de commit n'est plus utile
type nul > .gitignore
if exist ".git\hooks\pre-commit" del ".git\hooks\pre-commit"
git remote get-url origin >nul 2>&1
if errorlevel 1 git remote add origin https://github.com/pioupioucoder/Illusion.git
set BR=
for /f "delims=" %%b in ('git branch --show-current') do set BR=%%b
if "%BR%"=="" set BR=master
git add -A -f
for /f %%t in ('git write-tree') do set TREE=%%t
for /f %%c in ('git commit-tree %TREE% -m "mise a jour du jeu"') do set NEW=%%c
if "%NEW%"=="" goto ECHEC

echo.
echo [4/4] Envoi sur GitHub, branche %BR%
git push --force origin %NEW%:refs/heads/%BR%
if errorlevel 1 goto ECHEC

rem on garde seulement cette version en local : l'ancien historique est supprime
git update-ref refs/heads/%BR% %NEW%
git reflog expire --expire=now --all
git gc --prune=now --quiet

echo.
echo ============================================================
echo   C'EST ENVOYE
echo ============================================================
echo Lien GitHub :
git remote -v
echo Branche envoyee : %BR%
powershell -NoProfile -Command "$s = (Get-ChildItem .git -Recurse -Force -File | Measure-Object Length -Sum).Sum; 'Taille du dossier .git : ' + [math]::Round($s/1MB) + ' Mo'"
echo.
echo Attends 2 a 3 minutes puis recharge le site avec Ctrl+F5.
echo.
pause
exit /b 0

:ECHEC
echo.
echo ============================================================
echo   L'ENVOI A ECHOUE - rien n'a ete perdu sur ton PC
echo ============================================================
echo Copie-moi tout ce qui est ecrit au-dessus.
echo.
pause
exit /b 1
