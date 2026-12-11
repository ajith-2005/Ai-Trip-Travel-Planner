#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
REPORT_DIR="$PROJECT_ROOT/appium-tests/reports"
REPORT_FILE="$REPORT_DIR/appium-e2e-report.xlsx"
APPIUM_PID=""

mkdir -p "$REPORT_DIR"

cleanup() {
  if [ -n "${APPIUM_PID:-}" ]; then
    kill "$APPIUM_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

write_blocked_report() {
  local reason="$1"
  echo "[Report] Generating accurate infrastructure-blocked Appium Excel report: $reason"
  mkdir -p "$REPORT_DIR"
  node "$PROJECT_ROOT/appium-tests/app-e2e-tests.js" --blocked-reason "$reason" || true
}

verify_excel_report() {
  if [ ! -f "$REPORT_FILE" ]; then
    echo "ERROR: Expected Excel report not found at: $REPORT_FILE"
    return 1
  fi
  local size
  size=$(stat -c%s "$REPORT_FILE" 2>/dev/null || wc -c < "$REPORT_FILE")
  if [ "${size:-0}" -le 0 ]; then
    echo "ERROR: Excel report at $REPORT_FILE is empty (0 bytes)."
    return 1
  fi
  (
    cd "$PROJECT_ROOT/appium-tests"
    node --input-type=module -e "
      import ExcelJS from 'exceljs';
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile('$REPORT_FILE');
      const names = wb.worksheets.map(w => w.name + ' (' + w.rowCount + ' rows)');
      if (wb.worksheets.length < 2) throw new Error('Expected at least 2 worksheets');
      console.log('Verified readable Excel workbook:', '$REPORT_FILE', 'size=' + $size + ' bytes', 'sheets=' + names.join(', '));
    "
  )
}

echo "=============================================================="
echo "  Appium 2.19.0 + UiAutomator2 4.2.9 CI Emulator Runner"
echo "  Project Root : $PROJECT_ROOT"
echo "  Report Path  : $REPORT_FILE"
echo "=============================================================="

if [ ! -d "$PROJECT_ROOT/appium-tests/node_modules/exceljs" ] || [ ! -d "$PROJECT_ROOT/appium-tests/node_modules/webdriverio" ]; then
  echo "[0/6] Installing missing appium-tests dependencies (exceljs, webdriverio)..."
  (cd "$PROJECT_ROOT/appium-tests" && npm install)
fi

echo "[1/6] Waiting for Android emulator boot completion..."
adb wait-for-device || true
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
  write_blocked_report "Android emulator failed to reach sys.boot_completed=1 within 180s"
  verify_excel_report || true
  exit 1
fi

echo "[2/6] Configuring emulator screen, rotation & Chrome diagnostics..."
adb devices -l
adb shell wm dismiss-keyguard || true
adb shell input keyevent 82 || true
adb shell settings put system accelerometer_rotation 1 || true
adb shell dumpsys package com.android.chrome | grep -i versionName | head -n 5 || true

echo "[3/6] Verifying host server & configuring adb reverse..."
if ! curl -sf http://127.0.0.1:3000/api/health; then
  echo "ERROR: Localhost application server http://127.0.0.1:3000/api/health is unreachable."
  tail -n 60 "$PROJECT_ROOT/server-appium.log" || true
  write_blocked_report "Localhost app server http://127.0.0.1:3000/api/health was unreachable before Appium test start"
  verify_excel_report || true
  exit 1
fi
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
rm -f "$PROJECT_ROOT/appium-server.log"
nohup appium \
  --address 127.0.0.1 \
  --port 4723 \
  --allow-insecure=chromedriver_autodownload \
  > "$PROJECT_ROOT/appium-server.log" 2>&1 < /dev/null &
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
  cat "$PROJECT_ROOT/appium-server.log" || true
  write_blocked_report "Appium 2.19.0 server failed to become ready on 127.0.0.1:4723 within 40s"
  verify_excel_report || true
  exit 1
fi

echo "[5/6] Executing genuine 319-case Appium Mobile PWA test suite (WebDriver Classic)..."
node -e "import('fs').then(fs => { const pkg = JSON.parse(fs.readFileSync('$PROJECT_ROOT/appium-tests/node_modules/webdriverio/package.json', 'utf8')); const xls = JSON.parse(fs.readFileSync('$PROJECT_ROOT/appium-tests/node_modules/exceljs/package.json', 'utf8')); console.log('Installed WebdriverIO:', pkg.version, '| ExcelJS:', xls.version); })" || true
rm -f "$REPORT_FILE"
set +e
BASE_URL="$TARGET_APP_URL" \
APPIUM_HOST=127.0.0.1 \
APPIUM_PORT=4723 \
CHROMEDRIVER_DIR=/tmp/appium-chromedriver \
node "$PROJECT_ROOT/appium-tests/app-e2e-tests.js"
TEST_EXIT=$?
set -e

echo "[6/6] Appium suite finished with exit code: $TEST_EXIT"
ls -la /tmp/appium-chromedriver || true
for drv in /tmp/appium-chromedriver/chromedriver*; do
  if [ -x "$drv" ] && [ ! -d "$drv" ]; then
    echo "ChromeDriver binary: $drv -> $("$drv" --version 2>/dev/null || true)"
  fi
done

if [ ! -f "$REPORT_FILE" ] || [ ! -s "$REPORT_FILE" ]; then
  echo "WARNING: Appium test process exited ($TEST_EXIT) without writing $REPORT_FILE — generating accurate BLOCKED infrastructure report."
  write_blocked_report "Appium test process terminated unexpectedly (exit code $TEST_EXIT) before report write completed"
fi

verify_excel_report || true

if [ "$TEST_EXIT" -ne 0 ]; then
  echo "=== Last 150 lines of appium-server.log ==="
  tail -n 150 "$PROJECT_ROOT/appium-server.log" || true
  echo "=== Last 60 lines of server-appium.log ==="
  tail -n 60 "$PROJECT_ROOT/server-appium.log" || true
fi

exit "$TEST_EXIT"
