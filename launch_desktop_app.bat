@echo off
setlocal
title AI Smart Travel Planner - Desktop App (Electron)

echo ====================================================================
echo   AI Smart Travel Planner - Launching Standalone Desktop App
echo ====================================================================
echo.

where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js v20+ from https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [INFO] Dependencies not installed yet. Running setup.bat first...
    call setup.bat
    if %errorlevel% neq 0 exit /b 1
)

if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
    )
)

set PORT=3000
set ELECTRON_RUN_AS_NODE=
echo [INFO] Starting Electron Desktop Application...
call npm run app:start

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Desktop App exited unexpectedly.
    pause
    exit /b 1
)

endlocal
