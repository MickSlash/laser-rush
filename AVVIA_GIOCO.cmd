@echo off
cd /d "%~dp0"
echo LASER RUSH - Apri http://127.0.0.1:3000 nel browser
node scripts/install.mjs
if errorlevel 1 goto fine
node server.mjs
:fine
pause
