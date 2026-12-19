// The REST API as clients see it, from docs/specs/mock-api.md: status codes, validation and
// bodies that match the contract. Each todo becomes a test, then code, one at a time.

describe('airports', () => {
  test.todo('answers 400 when the query is missing');
});

describe('offers', () => {
  test.todo('answers 400 naming the field of an invalid search');
  test.todo('answers a search with offers that match the contract');
  test.todo('answers 404 for an unknown offer');
});

describe('holds', () => {
  test.todo('answers 201 with a new hold and 200 with the same hold for a repeat');
  test.todo('answers 400 for a hold without an idempotency key');
  test.todo('answers 422 when an idempotency key is reused for another request');
  test.todo('answers 409 with the current price when the price changed');
  test.todo('answers 409 when the offer is sold out');
  test.todo('answers 204 when releasing a hold');
  test.todo('answers 404 for an unknown hold');
});

describe('saved flights', () => {
  test.todo('answers 204 when saving or removing a saved flight');
  test.todo('answers 404 when saving an unknown offer');
});

describe('failure on demand', () => {
  test.todo('delays every response by the configured latency');
  test.todo('fails the configured share of requests with 503');
});
