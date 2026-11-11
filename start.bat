@echo off
cd /d "%~dp0"
if not exist .env (
  echo No .env file yet. Copy .env.example to .env and paste in your bot token first.
  pause
  exit /b 1
)
if not exist node_modules (
  echo First run: installing...
  call npm install || goto :fail
)
call npm run deploy || goto :fail
echo.
echo Bot is starting. Leave this window open. Close it to stop the bot.
call npm start
:fail
pause
