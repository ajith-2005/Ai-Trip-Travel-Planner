@echo off
title AI Smart Travel Planner - Localhost Launcher
color 0b

echo ==========================================================
echo    AI SMART TRAVEL PLANNER - LOCALHOST LAUNCHER
echo ==========================================================
echo.

:: 1. Check if package.json is in current folder. If not, check D:\AISMARTTRAVELPLANNER-main
if not exist "package.json" (
    echo [INFO] package.json not found in current folder: %CD%
    if exist "D:\AISMARTTRAVELPLANNER-main\package.json" (
        echo [OK] Found project in D:\AISMARTTRAVELPLANNER-main! Switching directory...
        cd /d "D:\AISMARTTRAVELPLANNER-main"
    ) else (
        echo.
        echo [ERROR] Could not find package.json!
        echo You launched this file from: %CD%
        echo.
        echo PLEASE DO ONE OF THE FOLLOWING:
        echo 1) Move this run_localhost.bat file into your project folder:
        echo    "D:\AISMARTTRAVELPLANNER-main\"
        echo    and double-click it there.
        echo.
        echo OR
        echo 2) Open CMD / PowerShell, then type:
        echo    cd /d D:\AISMARTTRAVELPLANNER-main
        echo    npm install
        echo    npm run dev
        echo.
        pause
        exit /b 1
    )
)

echo Current project folder: %CD%
echo.

:: 2. Check Node.js
echo [1/3] Checking Node.js installation...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)
echo Node.js version:
node -v
echo.

:: 3. Check dependencies
echo [2/3] Checking dependencies (node_modules)...
if not exist "node_modules\" (
    echo Installing packages via npm install (please wait 1-2 minutes)...
    call npm install
) else (
    echo Dependencies already installed!
)
echo.

:: 4. Start local server
echo [3/3] Starting full-stack server on http://localhost:3000 ...
echo Press Ctrl+C anytime to stop.
echo.

timeout /t 2 >nul
start http://localhost:3000
call npm run dev

pause
