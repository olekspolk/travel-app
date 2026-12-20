import { resetNotifications } from './fake-notifications';
import { server } from './server';

process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
process.env.EXPO_PUBLIC_SOCKET_URL = 'wss://socket.test';

// MSW's WebSocket mocking listens for a browser message on `window`. In React Native's
// Jest environment `window` is the global object, which has no addEventListener.
if (!('addEventListener' in globalThis)) {
  Object.assign(globalThis, { addEventListener: () => undefined });
}

// iOS keeps settings in its UserDefaults, a native module. Here they last for one test.
// `get` gives back what was set; after a restart of the app iOS gives a switch back as 0 or 1.
const mockStored = new Map<string, unknown>();
jest.mock('react-native/Libraries/Settings/Settings', () => ({
  default: {
    get: (key: string) => mockStored.get(key),
    set: (values: object) => {
      for (const [key, value] of Object.entries(values)) mockStored.set(key, value);
    },
  },
}));

jest.mock(
  'expo-notifications',
  () =>
    jest.requireActual<typeof import('./fake-notifications')>('./fake-notifications')
      .expoNotifications,
);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  mockStored.clear();
  resetNotifications();
  jest.useRealTimers();
});
afterAll(() => {
  server.close();
});
