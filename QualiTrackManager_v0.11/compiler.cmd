@echo off
cd /d "%~dp0"
where npm >nul 2>&1 || (echo Installez Node.js LTS puis relancez ce script. & pause & exit /b 1)
call npm install || (pause & exit /b 1)
call npm run build
pause
