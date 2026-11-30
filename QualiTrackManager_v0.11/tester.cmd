@echo off
cd /d "%~dp0"
call npm install || (pause & exit /b 1)
call npm start
pause
