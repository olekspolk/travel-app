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
const typescript = expoPreset.transform['\\.[jt]sx?$'];

const shared = { clearMocks: true, restoreMocks: true };

const app = {
  ...shared,
  displayName: 'app',
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/src/test/setup.ts'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/server/', '<rootDir>/contract/'],
  // Reuses jest-expo's Babel transform (its own babel-jest, hence the knip.json ignore).
  transform: { '\\.mjs$': typescript },
  transformIgnorePatterns: [
    expoPackagesPattern.replace('(?!(', `(?!(${esmPackages.join('|')}|`),
    ...otherIgnorePatterns,
  ],
  // MSW delivers WebSocket events on microtasks and immediates. Faking those stalls them,
  // so fake timers here cover setTimeout, setInterval and Date only.
  fakeTimers: { doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] },
};

// The mock API (docs/adr/0003-mock-api-on-nestjs.md) runs in Node, not React Native.
const server = {
  ...shared,
  displayName: 'server',
  testEnvironment: 'node',
  roots: ['<rootDir>/server', '<rootDir>/contract'],
  // SWC compiles the server's decorators, and Nest, which ships only ES modules, to CommonJS.
  // Like tsx, which runs the server, it emits no decorator metadata, so a missing @Inject fails
  // here too.
  transformIgnorePatterns: ['/node_modules/(?!@nestjs/)'],
  transform: {
    '\\.[jt]s$': [
      '@swc/jest',
      {
        jsc: {
          parser: { syntax: 'typescript', decorators: true },
          transform: { legacyDecorator: true },
          target: 'es2023',
        },
        module: { type: 'commonjs' },
      },
    ],
  },
};

// The first test of a file loads the whole app within its own 5 seconds. A worker on every core, Jest's
// default, slows that down until it times out on a busy computer, and finishes no sooner.
module.exports = { projects: [app, server], maxWorkers: '50%' };
