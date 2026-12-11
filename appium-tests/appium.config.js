/**
 * Appium 2.0 Capabilities & Device Configuration
 * Supports Android (UiAutomator2 + Chrome/PWA) and iOS (XCUITest + Safari/PWA).
 */

export const APPIUM_CONFIG = {
  hostname: process.env.APPIUM_HOST || '127.0.0.1',
  port: Number(process.env.APPIUM_PORT || 4723),
  path: process.env.APPIUM_PATH || '/',
  appUrl: (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  androidCapabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.ANDROID_DEVICE_NAME || 'Pixel_7_API_34',
    'appium:platformVersion': process.env.ANDROID_PLATFORM_VERSION || '14.0',
    browserName: 'Chrome',
    'appium:newCommandTimeout': 120,
    'appium:autoGrantPermissions': true,
  },
  iosCapabilities: {
    platformName: 'iOS',
    'appium:automationName': 'XCUITest',
    'appium:deviceName': process.env.IOS_DEVICE_NAME || 'iPhone 15',
    'appium:platformVersion': process.env.IOS_PLATFORM_VERSION || '17.4',
    browserName: 'Safari',
    'appium:newCommandTimeout': 120,
  },
  deviceMatrix: [
    { name: 'Google Pixel 8', os: 'Android 14', viewport: '412x915' },
    { name: 'Samsung Galaxy S24', os: 'Android 14', viewport: '360x780' },
    { name: 'OnePlus 12', os: 'Android 14', viewport: '412x915' },
    { name: 'iPhone 15 Pro', os: 'iOS 17.4', viewport: '393x852' },
    { name: 'iPad Air', os: 'iPadOS 17.4', viewport: '820x1180' },
  ],
};
