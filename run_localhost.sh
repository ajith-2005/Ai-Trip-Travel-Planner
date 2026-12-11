#!/bin/bash
# AI Smart Travel Planner - Localhost Launcher for Linux / macOS

echo "=========================================================="
echo "   AI SMART TRAVEL PLANNER - LOCALHOST LAUNCHER"
echo "=========================================================="
echo ""

if [ ! -f "package.json" ]; then
    echo "[ERROR] package.json not found in $(pwd)"
    echo "Please cd into the project directory and run ./run_localhost.sh"
    exit 1
fi

echo "[1/3] Checking Node.js..."
if ! command -v node &> /dev/null; then
    echo "[ERROR] Node.js is not installed. Please install Node.js from https://nodejs.org/"
    exit 1
fi
node -v

echo "[2/3] Checking dependencies..."
if [ ! -d "node_modules" ]; then
    echo "Installing packages with npm install..."
    npm install
else
    echo "Dependencies already installed."
fi

echo ""
echo "[3/3] Starting development server on http://localhost:3000..."
echo "Press Ctrl+C to stop."
echo ""
npm run dev
