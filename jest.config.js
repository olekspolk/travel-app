const expoPreset = require('jest-expo/jest-preset');

// These packages hand Jest ES modules: MSW 3 and several of its dependencies ship nothing
// else (some as .mjs), and immer and react-redux do for the react-native export condition.
// Jest runs CommonJS, so they go through the same Babel transform as the app.
const esmPackages = [
  'immer',
  'react-redux',
  'msw',
  '@mswjs',
  '@msw',
  '@open-draft',
  'rettime',
  'until-async',
  'headers-polyfill',
  'cookie',
  'tough-cookie',
];
// Expo swaps the global fetch for expo/fetch, whose native side is a stub under Jest and which
// MSW cannot intercept. Tests keep Node's fetch, so MSW sees every request. Workers inherit this.
process.env.EXPO_PUBLIC_USE_RN_FETCH = '1';

const [expoPackagesPattern, ...otherIgnorePatterns] = expoPreset.transformIgnorePatterns;

module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  // Reuses jest-expo's Babel transform (its own babel-jest, hence the knip.json ignore).
  transform: { '\\.mjs$': expoPreset.transform['\\.[jt]sx?$'] },
  transformIgnorePatterns: [
    expoPackagesPattern.replace('(?!(', `(?!(${esmPackages.join('|')}|`),
    ...otherIgnorePatterns,
  ],
  // MSW delivers WebSocket events on microtasks and immediates. Faking those stalls them,
  // so fake timers here cover setTimeout, setInterval and Date only.
  fakeTimers: { doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] },
  clearMocks: true,
  restoreMocks: true,
};
