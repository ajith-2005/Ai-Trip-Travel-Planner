#!/usr/bin/env bash
set -euo pipefail

echo "=============================================================="
echo "  Appium 2.19.0 + UiAutomator2 4.2.9 CI Emulator Runner"
echo "=============================================================="

echo "[1/6] Waiting for Android emulator boot completion..."
adb wait-for-device
BOOT_OK=0
for i in $(seq 1 90); do
  BOOT_STATE=$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)
  if [ "$BOOT_STATE" = "1" ]; then
    echo "Android emulator boot completed (attempt $i)!"
    BOOT_OK=1
    break
  fi
  sleep 2
done

if [ "$BOOT_OK" -ne 1 ]; then
  echo "ERROR: Android emulator did not report sys.boot_completed=1 in time."
  adb devices -l || true
  exit 1
fi

echo "[2/6] Configuring emulator screen, rotation & Chrome diagnostics..."
adb devices -l
adb shell wm dismiss-keyguard || true
adb shell input keyevent 82 || true
adb shell settings put system accelerometer_rotation 1 || true
adb shell dumpsys package com.android.chrome | grep -i versionName | head -n 5 || true

echo "[3/6] Verifying host server & configuring adb reverse..."
curl -sf http://127.0.0.1:3000/api/health
echo ""

TARGET_APP_URL="http://10.0.2.2:3000"
REVERSE_OK=0
for n in 1 2 3 4 5; do
  if adb reverse tcp:3000 tcp:3000; then
    REVERSE_OK=1
    break
  fi
  echo "adb reverse attempt $n/5 failed, retrying in 3s..."
  sleep 3
done

if [ "$REVERSE_OK" -eq 1 ]; then
  echo "adb reverse tcp:3000 tcp:3000 active -> targeting http://127.0.0.1:3000 (Secure Context)"
  TARGET_APP_URL="http://127.0.0.1:3000"
else
  echo "adb reverse unavailable -> targeting http://10.0.2.2:3000"
fi

echo "[4/6] Starting Appium 2.19.0 server with chromedriver_autodownload..."
mkdir -p /tmp/appium-chromedriver
rm -f appium-server.log
nohup appium \
  --address 127.0.0.1 \
  --port 4723 \
  --allow-insecure=chromedriver_autodownload \
  > appium-server.log 2>&1 < /dev/null &
APPIUM_PID=$!

APPIUM_READY=0
for i in $(seq 1 40); do
  if curl -sf http://127.0.0.1:4723/status > /dev/null; then
    echo "Appium 2.19.0 server is ready (PID=$APPIUM_PID)!"
    curl -sf http://127.0.0.1:4723/status
    echo ""
    APPIUM_READY=1
    break
  fi
  sleep 1
done

if [ "$APPIUM_READY" -ne 1 ]; then
  echo "ERROR: Appium server failed to become ready:"
  cat appium-server.log || true
  exit 1
fi

echo "[5/6] Executing genuine 319-case Appium Mobile PWA test suite (WebDriver Classic)..."
node -e "import('fs').then(fs => { const pkg = JSON.parse(fs.readFileSync('appium-tests/node_modules/webdriverio/package.json', 'utf8')); console.log('Installed WebdriverIO version:', pkg.version); })" || true
rm -f appium-tests/reports/appium-e2e-report.xlsx
set +e
BASE_URL="$TARGET_APP_URL" \
APPIUM_HOST=127.0.0.1 \
APPIUM_PORT=4723 \
CHROMEDRIVER_DIR=/tmp/appium-chromedriver \
node appium-tests/app-e2e-tests.js
TEST_EXIT=$?
set -e

echo "[6/6] Appium suite finished with exit code: $TEST_EXIT"
ls -la /tmp/appium-chromedriver || true
for drv in /tmp/appium-chromedriver/chromedriver*; do
  if [ -x "$drv" ] && [ ! -d "$drv" ]; then
    echo "ChromeDriver binary: $drv -> $("$drv" --version 2>/dev/null || true)"
  fi
done
if [ "$TEST_EXIT" -ne 0 ]; then
  echo "=== Last 150 lines of appium-server.log ==="
  tail -n 150 appium-server.log || true
  echo "=== Last 60 lines of server-appium.log ==="
  tail -n 60 server-appium.log || true
fi

kill "$APPIUM_PID" 2>/dev/null || true
exit "$TEST_EXIT"
