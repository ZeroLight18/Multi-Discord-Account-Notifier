@echo off
title Discord Multi-Account Notifier
echo.
echo ╔═══════════════════════════════════════════════════════════╗
echo ║   Discord Multi-Account Notifier                          ║
echo ║   Starting application...                                 ║
echo ╚═══════════════════════════════════════════════════════════╝
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Node.js is not installed!
    echo Please install Node.js from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

REM Check if node_modules exists
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo ERROR: Failed to install dependencies!
        pause
        exit /b 1
    )
)

REM Kill any existing instances
taskkill /F /IM node.exe /T >nul 2>&1

REM Wait a moment for processes to close
timeout /t 1 /nobreak >nul

REM Start the server in background so we can prompt for browser
start /B node server.js

REM Wait for server to start and accounts to load
timeout /t 2 /nobreak >nul

REM Ask if user wants to open browser
echo.
set /p OPEN_BROWSER="Open browser automatically? (Y/N): "
if /i "%OPEN_BROWSER%"=="Y" (
    start http://localhost:3000
)

echo.
echo Server is running. Press Ctrl+C to stop.
echo.

REM Wait for user to press a key
pause

REM Kill the server when done
taskkill /F /IM node.exe /T >nul 2>&1
