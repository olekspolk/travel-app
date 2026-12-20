import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

/**
 * Fake network for tests: add handlers per test with `server.use(...)`. Every screen with an offer
 * asks for the saved flights, so a test that isn't about them starts with none.
 */
export const server = setupServer(http.get('*/api/saved', () => HttpResponse.json([])));
