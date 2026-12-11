@echo off
setlocal enabledelayedexpansion
title AI Smart Travel Planner - Windows Setup

echo ====================================================================
echo   AI Smart Travel Planner - Automated Windows Setup
echo ====================================================================
echo.

REM 1. Verify Node.js is installed
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in your system PATH.
    echo Please install Node.js LTS ^(v20 or v22^) from: https://nodejs.org/
    echo After installing Node.js, reopen Command Prompt and run setup.bat again.
    echo.
    pause
    exit /b 1
)

REM 2. Verify npm is installed
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] npm was not found in your system PATH.
    echo Please reinstall Node.js from https://nodejs.org/ and ensure npm is included.
    echo.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -v') do set NODE_VER=%%v
for /f "delims=" %%v in ('npm -v') do set NPM_VER=%%v
echo [OK] Node.js detected: %NODE_VER%
echo [OK] npm detected: v%NPM_VER%
echo.

REM 3. Create .env from .env.example if not already present
if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo [OK] Created .env from .env.example.
        echo      ^(Optional^) Open .env and set GEMINI_API_KEY for live Gemini AI features.
        echo      Note: The app also works out of the box without an API key using the built-in travel engine.
        echo.
    )
) else (
    echo [OK] Existing .env file detected ^(kept unchanged^).
    echo.
)

REM 4. Install application dependencies
echo [1/3] Installing frontend and backend dependencies ^(npm install^)...
call npm install
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] npm install failed. Check your internet connection and Node.js version ^(v18+ required^).
    pause
    exit /b 1
)
echo [OK] Dependencies installed successfully.
echo.

REM 5. Run TypeScript validation
echo [2/3] Validating TypeScript types ^(npm run lint^)...
call npm run lint
if %errorlevel% neq 0 (
    echo [WARN] TypeScript check reported warnings; continuing to production build...
) else (
    echo [OK] TypeScript check passed.
)
echo.

REM 6. Build frontend bundle
echo [3/3] Building production assets ^(npm run build^)...
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Build failed. Review the error output above.
    pause
    exit /b 1
)

echo.
echo ====================================================================
echo   SETUP COMPLETE!
echo   Run start.bat ^(or "npm run dev"^) to launch on http://localhost:3000
echo ====================================================================
echo.
pause
endlocal
