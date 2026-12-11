# AI Smart Travel Planner — Local Windows & Full-Stack Setup Guide

An intelligent multi-day travel planner with Indian Rupee (₹) daily budgets, interactive Leaflet route maps, 5-day weather forecasts, origin-to-destination intercity transit calculator (Flight, Train, Bus, Car, Bike), curated famous places, packing checklist, expense tracker, PWA offline support, AI Concierge chat, voice transcription, and live voice concierge.

---

## Exact Localhost URL

Once running, open your browser to:

```text
http://localhost:3000
```

- Health Check Endpoint: `http://localhost:3000/api/health`
- Live Voice WebSocket Endpoint: `ws://localhost:3000/api/live-concierge`

---

## Required Software & Versions

| Software | Required Version | Download Link |
|---|---|---|
| **Node.js** | v18.18+, **v20 LTS** (recommended), or v22 LTS | https://nodejs.org/ |
| **npm** | v9+ (bundled automatically with Node.js) | Included with Node.js |
| **Web Browser** | Chrome 110+, Edge 110+, or Firefox 115+ | — |
| **Git** *(optional)* | v2.40+ (for pushing to GitHub) | https://git-scm.com/ |

---

## External Services & API Keys

| Service | Required? | Purpose | Setup |
|---|---|---|---|
| **Google Gemini API (`GEMINI_API_KEY`)** | Optional (Recommended) | Enables live AI trip generation, AI Concierge chat, activity swap, voice transcription, and live voice. Without a key, the built-in verified travel engine fallback works locally out of the box. | Create a key at https://aistudio.google.com/apikey and set `GEMINI_API_KEY=...` inside `.env`. |
| **OpenStreetMap & Nominatim** | Automatic (Free, no key) | Map tiles (`Leaflet`) and geocoding fallback for custom destinations. | No configuration required; requires internet connection. |
| **Open-Meteo Weather API** | Automatic (Free, no key) | Live 5-day destination weather forecasts (gracefully falls back when offline). | No configuration required. |

> **Data Persistence**: Saved trips, packing checklist state, and logged expenses are stored locally in the browser (`localStorage`), so no external database installation is required.

---

## Quick Start on Windows (Command Prompt / CMD)

### Option A — Automatic 2-Step Launch (`setup.bat` & `start.bat`)

1. Extract the downloaded ZIP file (for example, to `C:\AI_Smart_Travel_Planer`).
2. Open **Command Prompt (CMD)** (`Win + R` → type `cmd` → press Enter) and navigate into the extracted folder:
   ```cmd
   cd /d C:\AI_Smart_Travel_Planer
   ```
3. Run the automated setup script once:
   ```cmd
   setup.bat
   ```
   This verifies Node.js/npm, creates `.env` from `.env.example`, installs all dependencies (`npm install`), checks TypeScript, and builds the frontend bundle.
4. *(Optional)* Open `.env` in Notepad and add your `GEMINI_API_KEY` if you want live Gemini AI responses:
   ```cmd
   notepad .env
   ```
5. Start the application:
   ```cmd
   start.bat
   ```
   Your default browser will open automatically to **`http://localhost:3000`**. Press `Ctrl + C` in CMD to stop the server.

### Option B — Manual Windows CMD Commands

```cmd
cd /d C:\AI_Smart_Travel_Planer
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

## Available npm Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the Express backend + Vite frontend dev server on `http://localhost:3000`. |
| `npm run build` | Compiles production frontend & PWA bundle into `dist/`. |
| `npm start` | Starts the server (`tsx server.ts`). Set `NODE_ENV=production` to serve compiled `dist/`. |
| `npm run lint` | Runs strict TypeScript validation (`tsc --noEmit`). |
| `npm run test:selenium` | Runs Selenium Web E2E suite (320 cases) → `selenium-tests/reports/selenium-e2e-report.xlsx`. |
| `npm run test:appium` | Runs Appium Mobile/PWA E2E suite (320 cases) → `appium-tests/reports/appium-e2e-report.xlsx`. |
| `npm run test:security` | Runs backend security audit → `security-tests/reports/security-assessment-report.xlsx`. |
| `npm run test:load` | Runs 100-VU 1-minute baseline load test → `load-tests/reports/baseline-load-test-report.xlsx`. |
| `npm run test:all` | Runs all four test suites sequentially against `http://localhost:3000`. |

---

## Complete File & Folder Verification Checklist

- **Root Configuration & Windows Launchers**
  - `setup.bat` — Automated Windows CMD dependency installer & build validator
  - `start.bat` — Automated Windows CMD server starter (opens `http://localhost:3000`)
  - `run_localhost.bat` / `run_localhost.sh` — Legacy quick-start scripts (Windows / macOS & Linux)
  - `package.json` & `package-lock.json` — Complete runtime & dev dependency manifests (conflict-free)
  - `.env.example` — Template for `GEMINI_API_KEY`, `PORT`, `APP_URL`, `API_RATE_LIMIT_MAX`
  - `.gitignore` — Git ignore rules for `node_modules/`, `dist/`, `.env`
  - `vite.config.ts` — Vite 8 + React + Tailwind v4 + `vite-plugin-pwa` build configuration
  - `tsconfig.json` — TypeScript configuration
  - `index.html` — HTML entry point, Leaflet CSS, PWA manifest & meta tags
  - `metadata.json` — Application metadata
  - `README.md` — Complete setup, API, and testing documentation
- **Backend Server**
  - `server.ts` — Full Express + TypeScript + WebSocket backend (`/api/health`, `/api/generate-plan`, `/api/chat-concierge`, `/api/regenerate-activity`, `/api/transcribe-audio`, `/api/live-concierge`) with rate limiting, security headers, caching, and fallback travel engine
- **Frontend Source (`src/`)**
  - `src/main.tsx`, `src/App.tsx`, `src/index.css`, `src/types.ts`
  - `src/components/` (18 components): `Header.tsx`, `ItineraryView.tsx`, `InteractiveMap.tsx`, `TransitBreakdownView.tsx`, `PackingListView.tsx`, `BudgetView.tsx`, `LocalGuideView.tsx`, `TripGeneratorModal.tsx`, `CityExplorerModal.tsx`, `ExportModal.tsx`, `AIConciergeDrawer.tsx`, `LiveVoiceModal.tsx`, `AudioTranscriberModal.tsx`, `VoiceMicButton.tsx`, `FamousPlacesSection.tsx`, `WeatherWidget.tsx`, `PWAInstallButton.tsx`, `OfflineIndicator.tsx`
  - `src/data/`: `cities.ts`, `famousPlaces.ts`
  - `src/hooks/`: `useOnlineStatus.ts`, `usePWAInstall.ts`
  - `src/utils/`: `pricing.ts`, `storage.ts`, `transitCalculator.ts`, `weatherService.ts`, `audioService.ts`
- **Public & PWA Static Assets (`public/`)**
  - `public/icon.svg`, `public/apple-touch-icon.png`, `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/assets/`
- **Automated Test Suites, Excel Reports & CI/CD**
  - GitHub Repository: `https://github.com/ajith-2005/AI-Smart-Travel_Planner-.git`
  - `selenium-tests/tests/login-tests.js`, `selenium-tests/package.json`, `selenium-tests/reports/selenium-e2e-report.xlsx`
  - `appium-tests/app-e2e-tests.js`, `appium-tests/appium.config.js`, `appium-tests/package.json`, `appium-tests/reports/appium-e2e-report.xlsx`
  - `security-tests/security-audit.js`, `security-tests/package.json`, `security-tests/reports/security-assessment-report.xlsx`
  - `load-tests/baseline-load-test.js`, `load-tests/package.json`, `load-tests/reports/baseline-load-test-report.xlsx`
  - `.github/workflows/full-test-suite.yml` — GitHub Actions CI running all 4 suites and uploading downloadable `.xlsx` report artifacts
