@echo off
setlocal
title AI Smart Travel Planner - Local Server (http://localhost:3000)

echo ====================================================================
echo   AI Smart Travel Planner - Starting Local Server
echo ====================================================================
echo.

REM Verify Node.js is available
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js v20+ from https://nodejs.org/
    pause
    exit /b 1
)

REM Automatically run setup if node_modules is missing
if not exist "node_modules" (
    echo [INFO] Dependencies not installed yet. Running setup.bat first...
    echo.
    call setup.bat
    if %errorlevel% neq 0 exit /b 1
)

REM Ensure .env exists
if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo [INFO] Created default .env from .env.example.
    )
)

set PORT=3000

echo [INFO] Starting fullstack Express + Vite server on port %PORT%...
echo [INFO] Localhost URL: http://localhost:%PORT%
echo [INFO] Press Ctrl+C in this window to stop the server.
echo.

REM Open browser automatically after a short 3-second startup delay
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:%PORT%"

REM Launch fullstack server (Express API + WebSocket + Vite frontend)
call npm run dev

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Server stopped unexpectedly.
    pause
    exit /b 1
)

endlocal
