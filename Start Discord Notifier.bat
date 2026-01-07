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

REM Start the server in background
echo Starting Discord Notifier server...
echo.
start /B node server.js

REM Wait for server to start
timeout /t 3 /nobreak >nul

echo.
echo ╔═══════════════════════════════════════════════════════════╗
echo ║   Server is running at http://localhost:3000              ║
echo ╚═══════════════════════════════════════════════════════════╝
echo.
echo Press Y to open in browser, or any other key to exit...
echo.

choice /C YN /N /M "Open browser? (Y/N): "
if errorlevel 2 goto :end
if errorlevel 1 goto :openbrowser

:openbrowser
echo Opening browser...
start http://localhost:3000
goto :end

:end
echo.
echo Server is still running in the background.
echo To stop it, close this window or press Ctrl+C
echo.
pause
