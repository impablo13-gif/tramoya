@echo off
chcp 65001 >nul
title Tramoya (no cierres esta ventana mientras la uses)
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js 22 o posterior: https://nodejs.org & pause & exit /b 1)
if not exist node_modules (call npm ci || (pause & exit /b 1))
if not exist dist\index.html (call npm run build || (pause & exit /b 1))
netstat -ano | findstr /r /c:":5210 .*LISTENING" >nul && (start "" http://localhost:5210 & exit /b 0)
call npm start
pause
