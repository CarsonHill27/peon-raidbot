@echo off
cd /d "%~dp0"
if not exist node_modules call npm install
echo.
echo Open this link to add the bot to your server:
echo.
call node src/invite.js
echo.
pause
