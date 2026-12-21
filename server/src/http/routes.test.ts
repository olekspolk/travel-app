// The REST API as clients see it, from docs/specs/mock-api.md: status codes, validation and
// bodies that match the contract, over HTTP on a random port.

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AirportSchema,
  ApiErrorSchema,
  HoldSchema,
  OfferSchema,
  SavedFlightSchema,
  SearchSchema,
} from '@travel-app/contract';
import { z } from 'zod';

import { ApiModule } from './api.module';
import { CHAOS, type Chaos } from './chaos';
import { fakeDateOnly } from '../test/fake-date';

// Today is 2026-12-20 at every airport in these tests (9:12 in Toronto). Only Date is fake:
// the server needs real time.
const NOW = new Date('2026-12-20T14:12:00Z');

let app: INestApplication;
let base = '';

async function start(chaos: Chaos) {
  const moduleRef = await Test.createTestingModule({ imports: [ApiModule] })
    .overrideProvider(CHAOS)
    .useValue(chaos)
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.listen(0);
  base = await app.getUrl();
}

beforeEach(async () => {
  fakeDateOnly(NOW);
  await start({ latencyMs: 0, errorRate: 0 });
});
afterEach(async () => {
  await app.close();
});

const get = (path: string) => fetch(`${base}${path}`);

const torontoToVancouver = '/api/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy';

async function bodyOf<T>(response: Response, schema: z.ZodType<T>) {
  return schema.parse(await response.json());
}

test('answers 404 with the contract body for a path the API does not serve', async () => {
  const response = await get('/api/flights');

  expect(response.status).toBe(404);
  expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
});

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
  test('gives offers a higher version after a restart, so clients take them for newer', async () => {
    const search = async () => {
      const { offers } = await bodyOf(
        await get(`${torontoToVancouver}&currency=CAD`),
        SearchSchema,
      );
      return offers.map((offer) => offer.version);
    };
    const before = await search();
    await app.close();
    jest.setSystemTime(new Date('2026-12-20T14:13:00Z'));
    await start({ latencyMs: 0, errorRate: 0 });

    const after = await search();

    expect(Math.min(...after)).toBeGreaterThan(Math.max(...before));
  });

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

  test('answers 400 for a path with a broken percent-encoding', async () => {
    const response = await get('/api/offers/%FF?currency=CAD');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'path',
    });
  });

  test('answers 404 for an unknown offer', async () => {
    const response = await get('/api/offers/nothing?currency=CAD');

    expect(response.status).toBe(404);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });
});

describe('holds', () => {
  const offerId = 'YYZ-YVR.2027-01-15.AC115.1.economy';
  const standard = {
    offerId,
    fareId: 'standard',
    expectedPrice: { amount: 45500, currency: 'CAD' },
  };

  const placeHold = (body: unknown, key?: string) =>
    fetch(`${base}/api/holds`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(key === undefined ? {} : { 'Idempotency-Key': key }),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });

  const releaseHold = (holdId: string) =>
    fetch(`${base}/api/holds/${holdId}`, { method: 'DELETE' });

  async function seatsLeft() {
    return (await bodyOf(await get(`/api/offers/${offerId}?currency=CAD`), OfferSchema)).seatsLeft;
  }

  test('answers 201 with a new hold and 200 with the same hold for a repeat', async () => {
    const created = await placeHold(standard, 'k1');
    const repeated = await placeHold(standard, 'k1');

    expect(created.status).toBe(201);
    const hold = await bodyOf(created, HoldSchema);
    expect(hold).toMatchObject({
      offerId,
      fareId: 'standard',
      price: { amount: 45500, currency: 'CAD' },
      status: 'active',
      expiresAt: '2026-12-20T14:32:00.000Z',
    });
    expect(repeated.status).toBe(200);
    expect((await bodyOf(repeated, HoldSchema)).id).toBe(hold.id);
    expect(await seatsLeft()).toBe(3);
  });

  test('answers the hold by its id', async () => {
    const hold = await bodyOf(await placeHold(standard, 'k1'), HoldSchema);

    const response = await get(`/api/holds/${hold.id}`);

    expect(response.status).toBe(200);
    expect(await bodyOf(response, HoldSchema)).toMatchObject({ id: hold.id, status: 'active' });
  });

  test("answers an offer's active holds", async () => {
    const hold = await bodyOf(await placeHold(standard, 'k1'), HoldSchema);

    const response = await get(`/api/holds?offerId=${offerId}`);

    expect(response.status).toBe(200);
    expect(await bodyOf(response, z.array(HoldSchema))).toMatchObject([
      { id: hold.id, status: 'active' },
    ]);
  });

  test('answers 400 for holds without an offer', async () => {
    const response = await get('/api/holds');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'offerId',
    });
  });

  test('answers 400 for a hold without an idempotency key', async () => {
    const response = await placeHold(standard);

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'Idempotency-Key',
    });
  });

  test('answers 400 naming the field of a malformed hold', async () => {
    const response = await placeHold({ ...standard, fareId: 'first' }, 'k1');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'fareId',
    });
  });

  test('answers 400 for a hold whose body is not JSON', async () => {
    const response = await placeHold('hold, please', 'k1');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'body',
    });
  });

  test('answers 422 when an idempotency key is reused for another request', async () => {
    await placeHold(standard, 'k1');

    const flex = { ...standard, fareId: 'flex', expectedPrice: { amount: 58900, currency: 'CAD' } };
    const response = await placeHold(flex, 'k1');

    expect(response.status).toBe(422);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'idempotency-key-reused' });
  });

  test('answers 409 with the current price when the price changed', async () => {
    const response = await placeHold(
      { ...standard, expectedPrice: { amount: 44900, currency: 'CAD' } },
      'k2',
    );

    expect(response.status).toBe(409);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'price-changed',
      price: { amount: 45500, currency: 'CAD' },
    });
  });

  test('answers 409 when the offer is sold out', async () => {
    // AC 115 has 4 seats left; nine adults don't fit.
    const nineAdults = {
      offerId: 'YYZ-YVR.2027-01-15.AC115.9.economy',
      fareId: 'standard',
      expectedPrice: { amount: 409500, currency: 'CAD' },
    };

    const response = await placeHold(nineAdults, 'k3');

    expect(response.status).toBe(409);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'sold-out' });
  });

  test('answers 404 when holding an unknown offer', async () => {
    const response = await placeHold({ ...standard, offerId: 'nothing' }, 'k4');

    expect(response.status).toBe(404);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });

  test('answers 204 when releasing a hold, also once it is no longer active', async () => {
    const hold = await bodyOf(await placeHold(standard, 'k1'), HoldSchema);

    expect((await releaseHold(hold.id)).status).toBe(204);
    expect((await releaseHold(hold.id)).status).toBe(204);
    expect(await seatsLeft()).toBe(4);
  });

  test('answers 404 for an unknown hold', async () => {
    const found = await get('/api/holds/nothing');
    const released = await releaseHold('nothing');

    expect([found.status, released.status]).toEqual([404, 404]);
    expect(await bodyOf(found, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });
});

describe('saved flights', () => {
  const offerId = 'YYZ-YVR.2027-01-15.AC115.1.economy';
  const save = (id = offerId) => fetch(`${base}/api/saved/${id}`, { method: 'PUT' });
  const unsave = (id = offerId) => fetch(`${base}/api/saved/${id}`, { method: 'DELETE' });
  const restore = () => fetch(`${base}/api/saved/${offerId}/restore`, { method: 'POST' });

  async function savedIds() {
    const response = await get('/api/saved?currency=USD');
    expect(response.status).toBe(200);
    return (await bodyOf(response, z.array(SavedFlightSchema))).map((saved) => saved.offer.id);
  }

  test('answers 204 when saving or removing a saved flight', async () => {
    const saved = await save();
    const listed = await savedIds();
    const removed = await unsave();

    expect([saved.status, removed.status]).toEqual([204, 204]);
    expect(listed).toEqual([offerId]);
    expect(await savedIds()).toEqual([]);
  });

  test('answers saved flights in the currency asked for', async () => {
    await save();

    const response = await get('/api/saved?currency=USD');

    const [saved] = await bodyOf(response, z.array(SavedFlightSchema));
    expect(saved?.savedPrice).toEqual({ amount: 28397, currency: 'USD' });
  });

  test('answers 400 for saved flights without a currency', async () => {
    const response = await get('/api/saved');

    expect(response.status).toBe(400);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({
      error: 'invalid-request',
      field: 'currency',
    });
  });

  test('answers 204 when restoring a removed flight', async () => {
    await save();
    await unsave();

    const restored = await restore();

    expect(restored.status).toBe(204);
    expect(await savedIds()).toEqual([offerId]);
  });

  test('answers 404 when restoring a flight that was never saved', async () => {
    const response = await restore();

    expect(response.status).toBe(404);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });

  test('answers 404 when saving an unknown offer', async () => {
    const response = await save('nothing');

    expect(response.status).toBe(404);
    expect(await bodyOf(response, ApiErrorSchema)).toEqual({ error: 'not-found' });
  });
});

describe('failure on demand', () => {
  async function restart(chaos: Chaos) {
    await app.close();
    await start(chaos);
  }

  test('delays every response by the configured latency', async () => {
    await restart({ latencyMs: 200, errorRate: 0 });
    const started = performance.now();

    const response = await get('/api/airports?q=tor');

    expect(response.status).toBe(200);
    expect(performance.now() - started).toBeGreaterThanOrEqual(200);
  });

  test('delays the answers to requests no controller serves too', async () => {
    await restart({ latencyMs: 200, errorRate: 0 });
    const started = performance.now();

    const response = await get('/api/flights');

    expect(response.status).toBe(404);
    expect(performance.now() - started).toBeGreaterThanOrEqual(200);
  });

  test('fails requests no controller serves with 503 too', async () => {
    await restart({ latencyMs: 0, errorRate: 1 });

    const unknown = await get('/api/flights');
    const malformed = await fetch(`${base}/api/holds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'k1' },
      body: 'hold, please',
    });

    expect([unknown.status, malformed.status]).toEqual([503, 503]);
    expect(await bodyOf(malformed, ApiErrorSchema)).toEqual({ error: 'unavailable' });
  });

  test('fails the configured share of requests with 503, before doing anything', async () => {
    await restart({ latencyMs: 0, errorRate: 0.25 });
    const save = () =>
      fetch(`${base}/api/saved/YYZ-YVR.2027-01-15.AC115.1.economy`, { method: 'PUT' });
    jest.spyOn(Math, 'random').mockReturnValueOnce(0.2).mockReturnValueOnce(0.3);

    const failed = await save();
    const saved = await bodyOf(await get('/api/saved?currency=CAD'), z.array(SavedFlightSchema));

    expect(failed.status).toBe(503);
    expect(await bodyOf(failed, ApiErrorSchema)).toEqual({ error: 'unavailable' });
    expect(saved).toEqual([]);
  });
});
