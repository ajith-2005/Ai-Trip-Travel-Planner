/**
 * Appium 2.19.0 + UiAutomator2 4.2.9 Mobile PWA Capabilities & Environment Configuration
 *
 * Testing Scope:
 *   Target Type  : Mobile Progressive Web App (PWA)
 *   Application  : AI Smart Travel Planner (React + Vite PWA with manifest.webmanifest)
 *   Engine       : Appium 2.19.0 + UiAutomator2 4.2.9 + Android Emulator Chrome Mobile
 *   Protocol     : WebDriver Classic ('wdio:enforceWebDriverClassic': true)
 *                  Disables WebdriverIO v9's default WebDriver BiDi negotiation so Chrome 109
 *                  and Appium 2.19.0 communicate exclusively over standard W3C Classic HTTP.
 *   Note         : This project is a responsive Web / Mobile PWA (not a native Android APK).
 *                  All tests execute real mobile browser sessions on an Android Emulator
 *                  via Appium WebDriver protocol (no HTTP fetch substitution).
 *   Networking   : Uses `adb reverse tcp:3000 tcp:3000` so Chrome Mobile inside the emulator
 *                  accesses http://127.0.0.1:3000 as a Secure Context (PWA/Clipboard APIs).
 *                  Can also target http://10.0.2.2:3000 via BASE_URL env override.
 */

export const APPIUM_CONFIG = {
  testingScope: 'Mobile PWA on Android Emulator (Appium 2.19.0 + UiAutomator2 4.2.9 + Chrome Mobile | WebDriver Classic)',
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: process.env.APPIUM_PATH || '/',
  appUrl: (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, ''),
  androidCapabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
    ...(process.env.ANDROID_PLATFORM_VERSION
      ? { 'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION }
      : {}),
    browserName: 'Chrome',
    // Mandatory for WebdriverIO v9 + Appium 2.19 + Android Chrome 109:
    // Forces WebDriver Classic protocol and prevents unsupported WebDriver BiDi calls.
    'wdio:enforceWebDriverClassic': true,
    'appium:newCommandTimeout': 300,
    'appium:autoGrantPermissions': true,
    'appium:ignoreHiddenApiPolicyError': true,
    'appium:ensureWebviewsHavePages': true,
    'appium:adbExecTimeout': 120000,
    'appium:androidInstallTimeout': 120000,
    'appium:uiautomator2ServerInstallTimeout': 120000,
    'appium:uiautomator2ServerLaunchTimeout': 120000,
    'appium:chromedriverExecutableDir': process.env.CHROMEDRIVER_DIR || '/tmp/appium-chromedriver',
    'appium:showChromedriverLog': true,
    'goog:chromeOptions': {
      args: [
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-fre',
        '--disable-popup-blocking',
        '--disable-notifications',
        '--disable-translate',
      ],
    },
  },
};
