/**
 * Appium 2.0 Mobile PWA Capabilities & Environment Configuration
 *
 * Testing Scope:
 *   Target Type  : Mobile Progressive Web App (PWA)
 *   Application  : AI Smart Travel Planner (React + Vite PWA with manifest.webmanifest)
 *   Engine       : Appium 2.0 + UiAutomator2 Driver + Android Emulator Chrome Mobile
 *   Note         : This project is a responsive Web / Mobile PWA (not a native Android APK).
 *                  All tests execute real mobile browser sessions on an Android Emulator
 *                  via Appium WebDriver protocol (no HTTP fetch substitution).
 */

export const APPIUM_CONFIG = {
  testingScope: 'Mobile PWA on Android Emulator (Appium 2.0 + UiAutomator2 + Chrome Mobile)',
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: process.env.APPIUM_PATH || '/',
  // Inside Android Emulator, the host machine's localhost:3000 is reachable at 10.0.2.2:3000
  appUrl: (process.env.BASE_URL || 'http://10.0.2.2:3000').replace(/\/+$/, ''),
  androidCapabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
    ...(process.env.ANDROID_PLATFORM_VERSION
      ? { 'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION }
      : {}),
    browserName: 'Chrome',
    'appium:newCommandTimeout': 240,
    'appium:autoGrantPermissions': true,
    'appium:adbExecTimeout': 60000,
    'appium:uiautomator2ServerInstallTimeout': 60000,
    'appium:uiautomator2ServerLaunchTimeout': 60000,
    'appium:chromedriverAutodownload': true,
    'goog:chromeOptions': {
      args: [
        '--no-first-run',
        '--disable-fre',
        '--disable-popup-blocking',
        '--disable-notifications',
        '--disable-translate',
      ],
    },
  },
};
