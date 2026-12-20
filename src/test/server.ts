import { HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/** Fake network for tests: add handlers per test with `server.use(...)`. */
export const server = setupServer();

/** The mock API's answer while it can't serve a request. */
export const unavailable = () => HttpResponse.json({ error: 'unavailable' }, { status: 503 });
