// The REST API as clients see it, from docs/specs/mock-api.md: status codes, validation and
// bodies that match the contract, over HTTP on a random port.

import { AirportSchema, ApiErrorSchema, OfferSchema, SearchSchema } from '@contrail/contract';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { z } from 'zod';

import { ApiModule } from './api.module';

// Today is 2026-12-20 at every airport in these tests (9:12 in Toronto). Only Date is fake:
// the server needs real time.
const NOW = new Date('2026-12-20T14:12:00Z');

let app: INestApplication;
let base = '';

beforeEach(async () => {
  jest.useFakeTimers({
    now: NOW,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  const moduleRef = await Test.createTestingModule({ imports: [ApiModule] }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0);
  base = await app.getUrl();
});
afterEach(async () => {
  await app.close();
});

const get = (path: string) => fetch(`${base}${path}`);

const torontoToVancouver = '/api/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy';

async function bodyOf<T>(response: Response, schema: z.ZodType<T>) {
  return schema.parse(await response.json());
}

describe('airports', () => {
  test('answers the airports that match the query', async () => {
    const response = await get('/api/airports?q=tor');

    expect(response.status).toBe(200);
    const airports = await bodyOf(response, z.array(AirportSchema));
    expect(airports.map((airport) => airport.code)).toEqual(['YTZ', 'YYZ']);
  });

  test('answers 400 when the query is missing', async () => {
    const response = await get('/api/airports');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'q',
    });
  });
});

describe('offers', () => {
  test.each([
    ['to', '/api/offers?from=YYZ&to=YYZ&date=2027-01-15&adults=1&cabin=economy&currency=CAD'],
    ['date', '/api/offers?from=YYZ&to=YVR&date=2026-12-19&adults=1&cabin=economy&currency=CAD'],
    ['date', '/api/offers?from=YYZ&to=YVR&date=15.01.2027&adults=1&cabin=economy&currency=CAD'],
    ['adults', '/api/offers?from=YYZ&to=YVR&date=2027-01-15&adults=10&cabin=economy&currency=CAD'],
    ['cabin', '/api/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=first&currency=CAD'],
    ['currency', '/api/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy'],
  ])('answers 400 naming the field of an invalid search: %s', async (field, path) => {
    const response = await get(path);

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'invalid-search', field });
  });

  test('answers a search with offers that match the contract', async () => {
    const response = await get(`${torontoToVancouver}&currency=USD`);

    expect(response.status).toBe(200);
    const search = await bodyOf(response, SearchSchema);
    expect(search.offers.map((offer) => offer.segments[0]?.flightNumber)).toEqual([
      'F8 641',
      'PD 2391',
      'AC 115',
      'WS 701',
    ]);
    expect(search.offers[2]?.price).toEqual({ amount: 28397, currency: 'USD' });
  });

  test('answers an offer found by its id, in the currency asked for', async () => {
    const offerId = 'YYZ-YVR.2027-01-15.AC115.1.economy';

    const response = await get(`/api/offers/${offerId}?currency=CAD`);

    expect(response.status).toBe(200);
    const offer = await bodyOf(response, OfferSchema);
    expect(offer).toMatchObject({ id: offerId, price: { amount: 38900, currency: 'CAD' } });
  });

  test('answers 400 for an offer without a currency', async () => {
    const response = await get('/api/offers/YYZ-YVR.2027-01-15.AC115.1.economy');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'currency',
    });
  });

  test('answers 404 for an unknown offer', async () => {
    const response = await get('/api/offers/nothing?currency=CAD');

    expect(response.status).toBe(404);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });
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
