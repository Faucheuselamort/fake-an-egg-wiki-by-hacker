@echo off
chcp 65001 >nul
title Bot Fake an Egg
cd /d "%~dp0bot"
where node >nul 2>nul || (echo Installe Node.js depuis https://nodejs.org puis relance ce fichier. & pause & exit /b)
if not exist node_modules (echo Installation des modules... & call npm install)
if not exist .commandes-ok (call npm run commandes && echo ok> .commandes-ok)
:boucle
echo [%date% %time%] Demarrage du bot...
node src/index.js
echo Le bot s'est arrete. Redemarrage dans 5 secondes (ferme la fenetre pour l'arreter).
timeout /t 5 >nul
goto boucle
