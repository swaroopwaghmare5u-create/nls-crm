@echo off
title NLS CRM Website Server
cd /d "%~dp0"

echo.
echo ===================================================
echo   NLS CRM Website (Module 9 CRM + Helpdesk + AI)
echo   URL: http://localhost:3456
echo ===================================================
echo.

where node >nul 2>nul
if %errorlevel%==0 (
  echo [OK] Starting NLS CRM website server...
  start "" /b cmd /c "timeout /t 2 >nul & start \"\" http://localhost:3456"
  node server.js
  goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
  echo [OK] Starting static website server (AI features need Node.js)...
  start "" /b cmd /c "timeout /t 2 >nul & start \"\" http://localhost:3456"
  python -m http.server 3456 --directory public
  goto :eof
)

echo [INFO] Opening website directly in your browser...
start "" "%~dp0public\index.html"
goto :eof
