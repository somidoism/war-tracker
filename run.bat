@echo off
setlocal
title War Tracker (http://localhost:4027)
cd /d "%~dp0"

echo.
echo   War Tracker - 2027-2028 Consistency Tracker
echo   -------------------------------------------

rem Check if port 4027 is already listening so we don't spawn a duplicate server
netstat -ano | findstr ":4027 " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
  echo   Already running - opening http://localhost:4027
  start "" "http://localhost:4027"
  timeout /t 2 /nobreak >nul
  exit /b 0
)

if not exist "node_modules" (
  echo   Installing dependencies...
  call npm.cmd install
  if %errorlevel% neq 0 (
    echo.
    echo   Failed to install dependencies.
    pause
    exit /b %errorlevel%
  )
)

echo   Starting War Tracker at http://localhost:4027 ...
echo   Keep this window open while using War Tracker.
echo.
call npm.cmd run dev -- --open
if %errorlevel% neq 0 (
  echo.
  echo   War Tracker exited with an error.
  pause
  exit /b %errorlevel%
)
