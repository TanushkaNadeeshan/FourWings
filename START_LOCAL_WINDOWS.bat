@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 LTS first, then try again.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found. Reinstall Node.js including npm.
  pause
  exit /b 1
)
if not exist "node_modules\vinext\dist\cli.js" (
  echo Installing project dependencies, please wait...
  call npm ci
  if errorlevel 1 goto failed
)
echo Applying local database migrations...
call npm run db:local
if errorlevel 1 goto failed
echo Open http://127.0.0.1:5173/ in your browser.
echo Press Ctrl+C to stop the server.
call npm run dev:local
exit /b %ERRORLEVEL%
:failed
echo Setup failed. Review the error above.
pause
exit /b 1
