import { server } from './server';

process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
process.env.EXPO_PUBLIC_SOCKET_URL = 'wss://socket.test';

// MSW's WebSocket mocking listens for a browser message on `window`. In React Native's
// Jest environment `window` is the global object, which has no addEventListener.
if (!('addEventListener' in globalThis)) {
  Object.assign(globalThis, { addEventListener: () => undefined });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  jest.useRealTimers();
});
afterAll(() => {
  server.close();
});
