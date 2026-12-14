
@echo off
TITLE Loyus Signature - Compilation Windows
CLS

ECHO ========================================================
ECHO      LOYUS SIGNATURE - CREATION DE L'INSTALLATEUR
ECHO ========================================================
ECHO.
ECHO 1. Verification des outils...
node -v
ECHO.

ECHO 2. Lancement de la compilation (Vite + Electron Builder)...
ECHO Cette operation peut prendre quelques minutes.
ECHO.

call npm run build:win

IF %ERRORLEVEL% NEQ 0 (
    COLOR C0
    ECHO.
    ECHO ========================================================
    ECHO    ERREUR FATALE
    ECHO ========================================================
    ECHO Une erreur est survenue pendant la creation de l'app.
    ECHO Verifiez les logs ci-dessus.
    PAUSE
    EXIT /B %ERRORLEVEL%
)

COLOR A0
ECHO.
ECHO ========================================================
ECHO    SUCCES !
ECHO ========================================================
ECHO L'application a ete creee correctement.
ECHO Vous trouverez le fichier .exe dans le dossier :
ECHO dist-electron/
ECHO.
PAUSE
