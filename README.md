# AI Smart Travel Planner — Local Windows, Full-Stack & Automated QA Guide

An intelligent multi-day travel planner with Indian Rupee (₹) daily budgets, interactive Leaflet route maps, 5-day weather forecasts, origin-to-destination intercity transit calculator (Flight, Train, Bus, Car, Bike), curated famous places, packing checklist, expense tracker, PWA offline support, AI Concierge chat, voice transcription, and live voice concierge.

- **GitHub Repository**: `https://github.com/ajith-2005/AI-Smart-Travel_Planner-.git`
- **Localhost URL**: `http://localhost:3000`
- **Health Check Endpoint**: `http://localhost:3000/api/health`
- **Live Voice WebSocket Endpoint**: `ws://localhost:3000/api/live-concierge`

---

## Required Software & Versions

| Software | Required Version | Purpose |
|---|---|---|
| **Node.js** | v18.18+, **v20 LTS** (recommended), or v22 LTS | Runs Express backend, Vite frontend, and all test scripts |
| **npm** | v9+ (bundled with Node.js) | Dependency management |
| **Google Chrome** | Latest stable (120+) | Local app usage & Selenium WebDriver E2E tests |
| **Android Studio / Emulator + Appium 2.0** *(for local Appium runs)* | Android API 33+, Appium 2.x, UiAutomator2 driver | Running Mobile PWA Appium tests locally (automated automatically in GitHub Actions) |
| **Git** | v2.40+ | Pushing code to GitHub |

---

## External Services & API Keys

| Service | Required? | Purpose | Setup |
|---|---|---|---|
| **Google Gemini API (`GEMINI_API_KEY`)** | Optional (Recommended) | Enables live AI trip generation, AI Concierge chat, activity swap, voice transcription, and live voice. Without a key, the built-in verified local travel engine works cleanly without external paid API calls. | Create a key at https://aistudio.google.com/apikey and set `GEMINI_API_KEY=...` inside `.env` (never commit `.env`). |
| **OpenStreetMap & Nominatim** | Automatic (Free, no key) | Map tiles (`Leaflet`) and geocoding fallback for custom destinations. | No configuration required. |
| **Open-Meteo Weather API** | Automatic (Free, no key) | Live 5-day destination weather forecasts (gracefully falls back when offline). | No configuration required. |

> **Data Persistence**: Saved trips, packing checklist state, and logged expenses are stored locally in browser `localStorage`, so no external database installation is required.

---

## Quick Start on Windows (Command Prompt / CMD)

### Option A — Automatic 2-Step Launch (`setup.bat` & `start.bat`)

1. Extract or clone the repository (for example, to `C:\AI-Smart-Travel_Planner-`).
2. Open **Command Prompt (CMD)** (`Win + R` → type `cmd` → press Enter) and navigate into the project folder:
   ```cmd
   cd /d C:\AI-Smart-Travel_Planner-
   ```
3. Run the automated setup script once:
   ```cmd
   setup.bat
   ```
   This verifies Node.js/npm, creates `.env` from `.env.example`, installs all dependencies (`npm install`), checks TypeScript, and builds the frontend bundle.
4. *(Optional)* Open `.env` in Notepad to add your `GEMINI_API_KEY`:
   ```cmd
   notepad .env
   ```
5. Start the application:
   ```cmd
   start.bat
   ```
   Your default browser opens automatically to **`http://localhost:3000`**. Press `Ctrl + C` in CMD to stop the server.

### Option B — Manual Windows CMD Commands

```cmd
cd /d C:\AI-Smart-Travel_Planner-
npm install
copy .env.example .env
npm run build
npm run dev
```

To run in **production mode** on Windows CMD:
```cmd
npm run build
set NODE_ENV=production
npm start
```

---

## Four Automated Testing Suites & Excel Reports

All four suites follow strict engineering integrity: **zero hardcoded PASS values, zero artificial durations, zero HTTP substitution for Selenium/Appium, and honest non-zero exit codes whenever tests or performance SLAs fail**.

| # | Test Suite | Entry File | Scope & Execution Engine | Generated Excel Report |
|---|---|---|---|---|
| **1** | **Selenium Web E2E** | `selenium-tests/tests/login-tests.js` | **321** genuine individually executable Selenium WebDriver tests in real Google Chrome covering authentication/login/registration, all UI modules, forms, Leaflet map, trip generation, itinerary, route planner, packing CRUD, budget CRUD, local guide, AI concierge, export, validation, and XSS escaping. | `selenium-tests/reports/selenium-e2e-report.xlsx` |
| **2** | **Appium Mobile PWA E2E** | `appium-tests/app-e2e-tests.js` | **320** genuine individually executable Appium 2.0 + UiAutomator2 + WebdriverIO tests running against the **Mobile PWA in Android Emulator Chrome Mobile** (the project also includes an Android Capacitor wrapper in `android/`, while Appium E2E targets the Mobile PWA browser session). Covers login gate, PWA manifest, mobile viewport, W3C touch scrolling, portrait/landscape orientation, touch map controls, forms, packing/budget CRUD, and persistence. | `appium-tests/reports/appium-e2e-report.xlsx` |
| **3** | **Backend Security Assessment** | `security-tests/security-audit.js` | Defensive local OWASP Top 10 / API Security Top 10 audit: 17 static controls, 20 live HTTP runtime probes (headers, strict CORS, auth login/register/me/trips gates, HttpOnly cookie check, input validation, 413 DoS cap, malformed JSON 400, 404 JSON, real HTTP 429 rate-limit burst, secret boundary), plus live `npm audit --omit=dev --json` and full `npm audit --json`. | `security-tests/reports/backend-security-report.xlsx` |
| **4** | **Baseline Load Test** | `load-tests/baseline-load-test.js` | Genuine **100 concurrent virtual users continuously for 60 seconds** across 6 endpoints (`GET /api/health`, `GET /`, `GET /manifest.webmanifest`, `POST /api/generate-plan`, `POST /api/chat-concierge`, `POST /api/regenerate-activity`) using the isolated local engine (zero external paid API calls). Records Total Requests, RPS, Error %, Min/Avg/P50/P90/P95/P99/Max latency, endpoint breakdown, per-second time series, and per-VU metrics with strict SLA enforcement. | `load-tests/reports/baseline-load-test-report.xlsx` |

### Running Tests Locally (Windows CMD)

Start the app server in Terminal 1 (`npm run build && set NODE_ENV=production && set GEMINI_API_KEY= && npm start`), then in Terminal 2:

```cmd
:: 1. Selenium Web E2E (requires Google Chrome installed locally)
cd selenium-tests && npm install && cd ..
npm run test:selenium

:: 2. Appium Mobile PWA E2E (requires Android Emulator + Appium 2 server running on port 4723)
cd appium-tests && npm install && cd ..
set BASE_URL=http://10.0.2.2:3000
npm run test:appium

:: 3. Backend Security Assessment (run with default API_RATE_LIMIT_MAX=60)
npm run test:security

:: 4. Baseline Load Test (100 VUs x 60s; run server with API_RATE_LIMIT_MAX=100000 & GEMINI_API_KEY=)
npm run test:load
```

---

## Running All 4 Suites & Downloading Excel Reports in GitHub Actions

1. Ensure your GitHub repository is named **`AI-Smart-Travel_Planner-`** (`https://github.com/ajith-2005/AI-Smart-Travel_Planner-`).
   - If your linked repository currently has a different name, go to **GitHub → Settings → General → Repository name**, rename it to `AI-Smart-Travel_Planner-`, and push this project.
2. Push your code (or open the **Actions** tab → **Full QA, Security & Load Test Suite** → click **Run workflow**).
3. GitHub Actions automatically runs all 4 genuine test suites in parallel:
   - `Selenium Web E2E Tests (321 Cases)` (real Google Chrome)
   - `Appium Mobile PWA E2E Tests (320 Cases)` (real Android API 33 Emulator + Appium 2.0 + UiAutomator2)
   - `Backend Security Assessment` (static + live runtime probes + `npm audit`)
   - `Baseline Load Test (100 VUs / 60s)` (100 concurrent VUs across all 6 endpoints)
4. Scroll to the **Artifacts** section at the bottom of the completed workflow run to download:
   - `selenium-e2e-excel-report` → `selenium-e2e-report.xlsx`
   - `appium-e2e-excel-report` → `appium-e2e-report.xlsx`
   - `backend-security-excel-report` → `backend-security-report.xlsx`
   - `baseline-load-test-excel-report` → `baseline-load-test-report.xlsx`
   - **`all-test-excel-reports`** → Single ZIP bundle containing all four `.xlsx` Excel reports!

---

## Running Desktop App & Android Capacitor Wrapper

- **Desktop App (Electron)**: Run `launch_desktop_app.bat` (or `npm run app:start`). Connects to the unified backend at `http://localhost:3000`.
- **Android Capacitor Wrapper**: Run `npm run mobile:sync` to sync `dist/` into `android/`. Default demo login: `traveler@smartplanner.in` / `Travel@2026`.

---

## Complete File & Folder Verification Checklist

- **Root & Windows Launchers**: `setup.bat`, `start.bat`, `run_localhost.bat`, `run_localhost.sh`, `launch_desktop_app.bat`, `capacitor.config.ts`, `package.json`, `package-lock.json`, `.env.example`, `.gitignore`, `vite.config.ts`, `tsconfig.json`, `index.html`, `metadata.json`, `README.md`
- **Backend Server**: `server.ts`, `server/authStore.ts`
- **Desktop & Mobile Wrappers**: `electron/main.cjs`, `electron/preload.cjs`, `android/`
- **Frontend (`src/`)**: `main.tsx`, `App.tsx`, `index.css`, `types.ts`, `src/components/` (21 components), `src/data/` (`cities.ts`, `famousPlaces.ts`), `src/hooks/` (`useOnlineStatus.ts`, `usePWAInstall.ts`), `src/utils/` (`auth.ts`, `pricing.ts`, `storage.ts`, `transitCalculator.ts`, `weatherService.ts`, `audioService.ts`)
- **Public & PWA Assets (`public/`)**: `icon.svg`, `apple-touch-icon.png`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `public/assets/`
- **Automated Testing & CI/CD**:
  - `selenium-tests/tests/login-tests.js`, `selenium-tests/package.json`, `selenium-tests/reports/selenium-e2e-report.xlsx`
  - `appium-tests/app-e2e-tests.js`, `appium-tests/appium.config.js`, `appium-tests/run-ci-emulator.sh`, `appium-tests/package.json`, `appium-tests/reports/appium-e2e-report.xlsx`
  - `security-tests/security-audit.js`, `security-tests/package.json`, `security-tests/reports/backend-security-report.xlsx`
  - `load-tests/baseline-load-test.js`, `load-tests/package.json`, `load-tests/reports/baseline-load-test-report.xlsx`
  - `.github/workflows/full-test-suite.yml`
