import { setupServer } from 'msw/node';

/** Fake network for tests: add handlers per test with `server.use(...)`. */
export const server = setupServer();
