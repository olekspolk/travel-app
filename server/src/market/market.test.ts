// The market's behaviour, from docs/specs/mock-api.md. Each todo becomes a test, then code, one at a time.

import { HoldSchema, OfferSchema, type FareId, type SearchQuery } from '@travel-app/contract';

import { createMarket, type Market } from './market';

// Today is 2026-12-20 at every airport in these tests (9:12 in Toronto).
const NOW = new Date('2026-12-20T14:12:00Z');

let market: Market;
beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  market = createMarket();
});
afterEach(() => {
  market.close();
});

const codes = (airports: { code: string }[]) => airports.map((airport) => airport.code);

const torontoToVancouver: SearchQuery = {
  from: 'YYZ',
  to: 'YVR',
  date: '2027-01-15',
  adults: 1,
  cabin: 'economy',
  currency: 'CAD',
};

function offerOf(query: SearchQuery, flightNumber: string) {
  const offer = offersOf(query).find((each) => each.segments[0]?.flightNumber === flightNumber);
  if (!offer) throw new Error(`No ${flightNumber} in the search.`);
  return offer;
}

const farePrices = (offer: { fares: { price: { amount: number; currency: string } }[] }) =>
  offer.fares.map((fare) => `${fare.price.amount} ${fare.price.currency}`);

/** Everything the market sends on a channel, with the time it was sent. */
function listen(channel: string) {
  const received: { at: number; data: unknown }[] = [];
  market.on(channel, (data) => received.push({ at: Date.now(), data }));
  return received;
}

function searchIdOf(query: SearchQuery) {
  const result = market.search(query);
  if (result.kind !== 'found') throw new Error(`The search was refused: ${result.field}`);
  return result.search.searchId;
}

/** Every copy of the offers the market sent while time ran on, oldest first, per offer id. */
function historyOf(query: SearchQuery, milliseconds: number) {
  const sent = listen(`search:${searchIdOf(query)}`);
  const first = offersOf(query);
  jest.advanceTimersByTime(milliseconds);
  const changed = sent.map((change) => OfferSchema.parse(change.data));
  return first.map((offer) => [offer, ...changed.filter((each) => each.id === offer.id)]);
}

/** Holds the AC 115 fare at its current price, as a traveller who just saw it would. */
function holdAc115(query: SearchQuery, fareId: FareId, key: string) {
  const offer = offerOf(query, 'AC 115');
  const expectedPrice = offer.fares.find((fare) => fare.id === fareId)?.price ?? offer.price;
  return market.placeHold({ key, offerId: offer.id, fareId, expectedPrice });
}

function heldOf(result: ReturnType<Market['placeHold']>) {
  if (result.kind !== 'created' && result.kind !== 'repeated') {
    throw new Error(`The hold was refused: ${result.kind}`);
  }
  return result.hold;
}

/** Holds AC 115 Standard found by its id alone: nobody searched for it, so the market leaves it be. */
function holdQuietAc115(key: string) {
  const offerId = offerOf(torontoToVancouver, 'AC 115').id;
  market.close();
  market = createMarket();
  const expectedPrice = { amount: 45500, currency: 'CAD' } as const;
  return heldOf(market.placeHold({ key, offerId, fareId: 'standard', expectedPrice }));
}

const seatsLeftOf = (offerId: string) => market.offer(offerId, 'CAD')?.seatsLeft;

function offersOf(query: SearchQuery) {
  const result = market.search(query);
  if (result.kind !== 'found') throw new Error(`The search was refused: ${result.field}`);
  return result.search.offers;
}

describe('airports', () => {
  test('finds airports by city or name word, ignoring case and accents', () => {
    expect(codes(market.airports('tor'))).toEqual(['YTZ', 'YYZ']);
    expect(codes(market.airports('MONTRE'))).toEqual(['YUL']);
  });

  test('lists airports whose code matches before those matched by city or name', () => {
    expect(codes(market.airports('la'))).toEqual(['LAS', 'LAX', 'FLL', 'LGA', 'SLC']);
  });
  test('finds the airports that match every word', () => {
    expect(codes(market.airports('new york'))).toEqual(['JFK', 'LGA']);
    expect(codes(market.airports('toronto pearson'))).toEqual(['YYZ']);
    expect(codes(market.airports('san fran'))).toEqual(['SFO']);
  });
  test('finds airports with or without the apostrophe in their name', () => {
    expect(codes(market.airports("st. john's"))).toEqual(['YYT']);
    expect(codes(market.airports('st johns'))).toEqual(['YYT']);
  });
  test('returns at most 10 airports', () => {
    expect(market.airports('international')).toHaveLength(10);
  });
  test('finds airports by a single letter', () => {
    expect(codes(market.airports('q'))).toEqual(['YQB']);
  });
  test('returns the popular airports, busiest first, for an empty query', () => {
    expect(codes(market.airports(''))).toEqual([
      'YYZ',
      'YVR',
      'YUL',
      'YYC',
      'YEG',
      'YOW',
      'YWG',
      'YHZ',
      'YTZ',
      'YLW',
    ]);
  });
});

describe('search', () => {
  test('lists the offers of a search by departure time', () => {
    const offers = offersOf(torontoToVancouver);

    expect(offers.map((offer) => offer.segments[0]?.flightNumber)).toEqual([
      'F8 641',
      'PD 2391',
      'AC 115',
      'WS 701',
    ]);
  });
  test('gives departure and arrival in the local time and time zone of each airport', () => {
    const offer = offerOf(torontoToVancouver, 'AC 115');

    expect(offer.segments).toEqual([
      {
        flightNumber: 'AC 115',
        from: 'YYZ',
        fromCity: 'Toronto',
        to: 'YVR',
        toCity: 'Vancouver',
        departure: { at: '2027-01-15T08:00:00-05:00', timeZone: 'America/Toronto' },
        arrival: { at: '2027-01-15T10:25:00-08:00', timeZone: 'America/Vancouver' },
        aircraft: 'Boeing 737 MAX 8',
      },
    ]);
    expect(offer.durationMinutes).toBe(325);
    expect(offer.seatsLeft).toBe(4);
  });
  test('gives a flight with a stop one segment per flight', () => {
    const offer = offerOf(torontoToVancouver, 'F8 641');

    expect(offer.segments.map((segment) => [segment.departure.at, segment.arrival.at])).toEqual([
      ['2027-01-15T06:00:00-05:00', '2027-01-15T08:35:00-07:00'],
      ['2027-01-15T10:00:00-07:00', '2027-01-15T11:10:00-08:00'],
    ]);
    expect(offer.stops).toBe(1);
    expect(offer.durationMinutes).toBe(490);
  });
  test('prices Basic, Standard and Flex for one adult in CAD', () => {
    const offer = offerOf(torontoToVancouver, 'AC 115');

    expect(farePrices(offer)).toEqual(['38900 CAD', '45500 CAD', '58900 CAD']);
    expect(offer.price).toEqual({ amount: 38900, currency: 'CAD' });
  });
  test('converts each fare to USD on its own, rounding half up to the cent', () => {
    const offer = offerOf({ ...torontoToVancouver, currency: 'USD' }, 'AC 115');

    expect(farePrices(offer)).toEqual(['28397 USD', '33215 USD', '42997 USD']);
  });
  test('prices fares for all adults', () => {
    const offer = offerOf({ ...torontoToVancouver, adults: 2 }, 'AC 115');

    expect(farePrices(offer)).toEqual(['77800 CAD', '91000 CAD', '117800 CAD']);
  });
  test('prices premium economy and business from the economy price', () => {
    const premium = offerOf({ ...torontoToVancouver, cabin: 'premium-economy' }, 'AC 115');
    const business = offerOf({ ...torontoToVancouver, cabin: 'business' }, 'AC 115');

    expect(farePrices(premium)).toEqual(['62200 CAD', '68800 CAD', '82200 CAD']);
    expect(farePrices(business)).toEqual(['116700 CAD', '123300 CAD', '136700 CAD']);
  });
  test('returns the same search id and flights for the same search', () => {
    const montrealToCalgary: SearchQuery = { ...torontoToVancouver, from: 'YUL', to: 'YYC' };
    const first = market.search(montrealToCalgary);
    market.close();
    market = createMarket();

    const again = market.search(montrealToCalgary);

    expect(again).toEqual(first);
    expect(offersOf(montrealToCalgary).length).toBeGreaterThan(0);
  });
  test.each([
    { to: 'YUL', minutes: [80, 90], dollars: [95, 176] },
    { to: 'HNL', minutes: [610, 630], dollars: [533, 992] },
  ])('takes the time and the price of the distance to $to', ({ to, minutes, dollars }) => {
    const offers = offersOf({ ...torontoToVancouver, to });

    for (const { durationMinutes, price } of offers) {
      expect(durationMinutes).toBeGreaterThanOrEqual(minutes[0] ?? NaN);
      expect(durationMinutes).toBeLessThanOrEqual(minutes[1] ?? NaN);
      expect(price.amount).toBeGreaterThanOrEqual((dollars[0] ?? NaN) * 100);
      expect(price.amount).toBeLessThanOrEqual((dollars[1] ?? NaN) * 100);
    }
  });
  test('has flights between any two airports', () => {
    const everyCode =
      'YYZ YTZ YUL YOW YQB YHM YXU YQT YVR YYJ YLW YYC YEG YZF YXY YWG YQR YXE YHZ YYG YQM YFC YSJ YYT ' +
      'JFK LGA EWR BOS PHL IAD DCA CLT ATL MIA FLL MCO TPA DTW ORD MDW MSP DFW IAH AUS BNA DEN SLC PHX ' +
      'LAS LAX SAN SFO SEA PDX HNL';

    for (const to of everyCode.split(' ').filter((code) => code !== 'YYZ')) {
      expect(offersOf({ ...torontoToVancouver, to }).length).toBeGreaterThanOrEqual(3);
    }
  });
  test('returns no offers more than 330 days ahead', () => {
    expect(offersOf({ ...torontoToVancouver, date: '2027-11-15' })).toHaveLength(4);
    expect(offersOf({ ...torontoToVancouver, date: '2027-11-16' })).toEqual([]);
  });
  test('rejects a search from and to the same airport', () => {
    expect(market.search({ ...torontoToVancouver, to: 'YYZ' })).toEqual({
      kind: 'invalid',
      field: 'to',
    });
  });
  test('rejects a search for an unknown airport', () => {
    expect(market.search({ ...torontoToVancouver, from: 'XXX' })).toEqual({
      kind: 'invalid',
      field: 'from',
    });
    expect(market.search({ ...torontoToVancouver, to: 'XXX' })).toEqual({
      kind: 'invalid',
      field: 'to',
    });
  });
  test('rejects a date before today at the origin airport', () => {
    expect(market.search({ ...torontoToVancouver, date: '2026-12-19' })).toEqual({
      kind: 'invalid',
      field: 'date',
    });
    expect(offersOf({ ...torontoToVancouver, date: '2026-12-20' })).toHaveLength(4);
  });

  test('judges today by the clock at the origin airport', () => {
    // 22:00 on 2026-12-20 in Toronto is already 2026-12-21 in UTC.
    jest.setSystemTime(new Date('2026-12-21T03:00:00Z'));

    expect(offersOf({ ...torontoToVancouver, date: '2026-12-20' })).toHaveLength(4);
  });
});

describe('offer', () => {
  test('finds an offer by its id without a search', () => {
    const searched = offerOf({ ...torontoToVancouver, adults: 2, cabin: 'business' }, 'AC 115');
    market.close();
    market = createMarket();

    expect(market.offer(searched.id, 'CAD')).toEqual(searched);
  });

  test.each([
    ['a date before today', 'YYZ-YVR.2026-12-19.AC115.1.economy'],
    ['a date not published yet', 'YYZ-YVR.2027-11-16.AC115.1.economy'],
    ['an unknown airport', 'ZZZ-YVR.2027-01-15.AC115.1.economy'],
  ])('finds no offer for an id with %s', (_case, offerId) => {
    expect(market.offer(offerId, 'CAD')).toBeUndefined();
  });

  test('gives an offer what its search asked for and the cities of its airports', () => {
    const forTwo = { ...torontoToVancouver, adults: 2, cabin: 'business' } as const;
    const { id } = offerOf(forTwo, 'F8 641');

    const offer = market.offer(id, 'CAD');

    expect(offer).toMatchObject({ adults: 2, cabin: 'business' });
    expect(offer?.segments.map(({ fromCity, toCity }) => [fromCity, toCity])).toEqual([
      ['Toronto', 'Calgary'],
      ['Calgary', 'Vancouver'],
    ]);
  });
  test('finds no offer for an unknown id', () => {
    expect(market.offer('YYZ-YVR.2027-01-15.AC999.1.economy', 'CAD')).toBeUndefined();
    expect(market.offer('not an offer', 'CAD')).toBeUndefined();
  });
});

describe('market', () => {
  test('changes watched offers every 5 to 15 seconds', () => {
    const changes = listen(`search:${searchIdOf(torontoToVancouver)}`);

    jest.advanceTimersByTime(4_999);
    expect(changes).toEqual([]);
    jest.advanceTimersByTime(115_001);

    const tickTimes = [...new Set(changes.map((change) => change.at))];
    const waits = tickTimes.map((time, i) => time - (tickTimes[i - 1] ?? NOW.getTime()));
    expect(tickTimes.length).toBeGreaterThanOrEqual(8);
    for (const wait of waits) expect(wait).toBeGreaterThanOrEqual(5_000);
    for (const wait of waits) expect(wait).toBeLessThanOrEqual(15_000);
  });
  test('leaves offers nobody searched for or saved unchanged', () => {
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;
    market.close();
    market = createMarket();
    const changes = listen(`offer:${offerId}:CAD`);

    jest.advanceTimersByTime(120_000);

    expect(changes).toEqual([]);
    expect(market.offer(offerId, 'CAD')?.version).toBe(0);
  });
  test('moves a Basic price by 3 to 8 percent, rounded to the whole dollar', () => {
    for (const offers of historyOf(torontoToVancouver, 3_600_000)) {
      const prices = offers.map((offer) => offer.price.amount);
      const moves = prices.slice(1).map((price, i) => [prices[i] ?? 0, price] as const);
      for (const [before, after] of moves.filter(([before, after]) => before !== after)) {
        expect(after % 100).toBe(0);
        expect(Math.abs(after - before)).toBeGreaterThanOrEqual(before * 0.03 - 50);
        expect(Math.abs(after - before)).toBeLessThanOrEqual(before * 0.08 + 50);
      }
    }
  });
  test('keeps Standard and Flex at their difference to Basic', () => {
    for (const offers of historyOf({ ...torontoToVancouver, adults: 2 }, 600_000)) {
      for (const [basic, standard, flex] of offers.map((offer) => offer.fares)) {
        expect((standard?.price.amount ?? 0) - (basic?.price.amount ?? 0)).toBe(13200);
        expect((flex?.price.amount ?? 0) - (basic?.price.amount ?? 0)).toBe(40000);
      }
    }
  });
  test('marks an offer sold out when its last seat goes, and stops changing it', () => {
    const [ac115] = historyOf(torontoToVancouver, 3_600_000).filter(
      (offers) => offers[0]?.segments[0]?.flightNumber === 'AC 115',
    );
    const last = ac115?.at(-1);

    expect(last).toMatchObject({ seatsLeft: 0, status: 'sold-out' });
    expect(ac115?.filter((offer) => offer.status === 'sold-out')).toHaveLength(1);
  });
  test('adds 1 to the version of a changed offer', () => {
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;
    const changes = listen(`offer:${offerId}:CAD`);

    jest.advanceTimersByTime(600_000);

    const versions = changes.map((change) => OfferSchema.parse(change.data).version);
    expect(versions.length).toBeGreaterThan(0);
    expect(versions).toEqual(versions.map((_, i) => i + 1));
    expect(market.offer(offerId, 'CAD')?.version).toBe(versions.at(-1));
  });
  test('sends a changed offer on its search channels and its offer channel in each currency', () => {
    const inUsd = { ...torontoToVancouver, currency: 'USD' } as const;
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;
    const searches = [
      listen(`search:${searchIdOf(torontoToVancouver)}`),
      listen(`search:${searchIdOf(inUsd)}`),
    ];
    const cad = listen(`offer:${offerId}:CAD`);
    const usd = listen(`offer:${offerId}:USD`);

    jest.advanceTimersByTime(600_000);

    const latestCad = OfferSchema.parse(cad.at(-1)?.data);
    const latestUsd = OfferSchema.parse(usd.at(-1)?.data);
    expect(latestUsd.version).toBe(latestCad.version);
    expect(latestUsd.price.currency).toBe('USD');
    for (const search of searches) {
      const offers = search.map((change) => OfferSchema.parse(change.data));
      expect(offers.filter((offer) => offer.id === offerId).at(-1)?.version).toBe(
        latestCad.version,
      );
    }
  });
});

describe('search channels', () => {
  test('sends a new listener the offers that changed, as they stand now', () => {
    const searchId = searchIdOf(torontoToVancouver);
    heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));

    const sent = listen(`search:${searchId}`);

    expect(sent.map((each) => each.data)).toEqual([offerOf(torontoToVancouver, 'AC 115')]);
  });

  test('sends a new listener nothing while no offer has changed', () => {
    const sent = listen(`search:${searchIdOf(torontoToVancouver)}`);

    expect(sent).toEqual([]);
  });

  test('sends a new listener only the offers of its own search', () => {
    const forTwo = searchIdOf({ ...torontoToVancouver, adults: 2 });
    heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));

    const sent = listen(`search:${forTwo}`);

    expect(sent.map((each) => OfferSchema.parse(each.data))).toMatchObject([
      { id: 'YYZ-YVR.2027-01-15.AC115.2.economy', seatsLeft: 3 },
    ]);
  });
});

describe('offer channels', () => {
  const ac115 = (adults: number) => `YYZ-YVR.2027-01-15.AC115.${adults}.economy`;
  const standard = { amount: 45500, currency: 'CAD' } as const;

  test('sends a new listener of an offer the offer as it stands now, if it changed', () => {
    const offerId = holdQuietAc115('k1').offerId;

    const changed = listen(`offer:${offerId}:USD`);
    const unchanged = listen('offer:YYZ-YVR.2027-01-15.WS701.1.economy:USD');

    expect(changed.map((change) => change.data)).toEqual([market.offer(offerId, 'USD')]);
    expect(OfferSchema.parse(changed[0]?.data).seatsLeft).toBe(3);
    expect(unchanged).toEqual([]);
  });
  test('sends a hold on an offer reached by its id alone to its listeners', () => {
    const sent = listen(`offer:${ac115(1)}:CAD`);

    heldOf(
      market.placeHold({
        key: 'k1',
        offerId: ac115(1),
        fareId: 'standard',
        expectedPrice: standard,
      }),
    );

    expect(sent.map((each) => OfferSchema.parse(each.data).seatsLeft)).toEqual([3]);
  });

  test('sends a change of a flight on the offer channels of every adults count listened to', () => {
    offersOf(torontoToVancouver);
    const sent = listen(`offer:${ac115(2)}:USD`);

    heldOf(
      market.placeHold({
        key: 'k1',
        offerId: ac115(1),
        fareId: 'standard',
        expectedPrice: standard,
      }),
    );

    expect(sent.map((each) => OfferSchema.parse(each.data))).toMatchObject([
      { id: ac115(2), seatsLeft: 3, version: 1, price: { currency: 'USD' } },
    ]);
  });
});

describe('holds', () => {
  test('holds a fare at its current price for 20 minutes', () => {
    const offer = offerOf(torontoToVancouver, 'AC 115');

    const result = market.placeHold({
      key: 'k1',
      offerId: offer.id,
      fareId: 'standard',
      expectedPrice: { amount: 45500, currency: 'CAD' },
    });

    expect(result).toEqual({
      kind: 'created',
      hold: {
        id: expect.any(String),
        offerId: offer.id,
        fareId: 'standard',
        price: { amount: 45500, currency: 'CAD' },
        status: 'active',
        expiresAt: '2026-12-20T14:32:00.000Z',
        serverTime: '2026-12-20T14:12:00.000Z',
      },
    });
  });
  test('sets aside a seat per adult while a hold is active', () => {
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;
    const forTwo = { ...torontoToVancouver, adults: 2 };

    heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));
    expect(seatsLeftOf(offerId)).toBe(3);
    heldOf(holdAc115(forTwo, 'basic', 'k2'));
    expect(seatsLeftOf(offerId)).toBe(1);
  });
  test('returns the same hold for a repeated idempotency key', () => {
    const first = heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));

    const again = holdAc115(torontoToVancouver, 'standard', 'k1');

    expect(again).toEqual({ kind: 'repeated', hold: first });
    expect(seatsLeftOf(first.offerId)).toBe(3);
  });
  test('refuses an idempotency key reused for another request', () => {
    heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));

    expect(holdAc115(torontoToVancouver, 'flex', 'k1')).toEqual({ kind: 'key-reused' });
    expect(seatsLeftOf(offerOf(torontoToVancouver, 'AC 115').id)).toBe(3);
  });
  test('refuses a hold at a price that is no longer current', () => {
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;

    const result = market.placeHold({
      key: 'k2',
      offerId,
      fareId: 'standard',
      expectedPrice: { amount: 44900, currency: 'CAD' },
    });

    expect(result).toEqual({ kind: 'price-changed', price: { amount: 45500, currency: 'CAD' } });
    expect(seatsLeftOf(offerId)).toBe(4);
  });
  test('refuses a hold when too few seats are left', () => {
    const forFive = { ...torontoToVancouver, adults: 5 };

    expect(holdAc115(forFive, 'basic', 'k1')).toEqual({ kind: 'sold-out' });
    heldOf(holdAc115({ ...torontoToVancouver, adults: 4 }, 'basic', 'k2'));
    expect(holdAc115(torontoToVancouver, 'basic', 'k3')).toEqual({ kind: 'sold-out' });
  });

  test('refuses a hold on an offer the market never made', () => {
    const result = market.placeHold({
      key: 'k1',
      offerId: 'YYZ-YVR.2027-01-15.AC999.1.economy',
      fareId: 'basic',
      expectedPrice: { amount: 38900, currency: 'CAD' },
    });

    expect(result).toEqual({ kind: 'not-found' });
  });
  test('keeps the held price while the market moves the offer', () => {
    const { id } = heldOf(holdAc115(torontoToVancouver, 'standard', 'k1'));

    jest.advanceTimersByTime(19 * 60_000);

    expect(market.hold(id)).toMatchObject({
      price: { amount: 45500, currency: 'CAD' },
      status: 'active',
    });
  });
  test('expires a hold after 20 minutes and gives its seats back', () => {
    const { id, offerId } = holdQuietAc115('k1');

    jest.advanceTimersByTime(20 * 60_000 - 1);
    expect(market.hold(id)?.status).toBe('active');
    expect(seatsLeftOf(offerId)).toBe(3);
    jest.advanceTimersByTime(1);

    expect(market.hold(id)).toMatchObject({
      status: 'expired',
      serverTime: '2026-12-20T14:32:00.000Z',
    });
    expect(seatsLeftOf(offerId)).toBe(4);
  });

  test('lists the active holds of an offer, newest first', () => {
    const { id: older, offerId } = holdQuietAc115('k1');
    const expectedPrice = { amount: 45500, currency: 'CAD' } as const;
    const holdAgain = (key: string) =>
      heldOf(market.placeHold({ key, offerId, fareId: 'standard', expectedPrice })).id;
    jest.advanceTimersByTime(1_000);
    const newer = holdAgain('k2');
    const released = holdAgain('k3');
    market.releaseHold(released);

    expect(market.holdsOf(offerId).map((hold) => hold.id)).toEqual([newer, older]);
    expect(market.holdsOf('YYZ-YVR.2027-01-15.WS701.1.economy')).toEqual([]);
  });

  test('finds no hold for an unknown id', () => {
    expect(market.hold('not a hold')).toBeUndefined();
  });
  test('releases an active hold and gives its seats back', () => {
    const { id, offerId } = holdQuietAc115('k1');

    expect(market.releaseHold(id)).toBe('released');

    expect(market.hold(id)?.status).toBe('released');
    expect(seatsLeftOf(offerId)).toBe(4);
  });

  test('releases a hold that is no longer active without giving seats back twice', () => {
    const { id, offerId } = holdQuietAc115('k1');
    jest.advanceTimersByTime(20 * 60_000);

    expect(market.releaseHold(id)).toBe('released');
    expect(market.releaseHold(id)).toBe('released');

    expect(market.hold(id)?.status).toBe('expired');
    expect(seatsLeftOf(offerId)).toBe(4);
  });

  test('releases no hold for an unknown id', () => {
    expect(market.releaseHold('not a hold')).toBe('not-found');
  });
  test('sends a hold on its channel when its status changes', () => {
    const expiring = holdQuietAc115('k1');
    const released = heldOf(
      market.placeHold({
        key: 'k2',
        offerId: expiring.offerId,
        fareId: 'standard',
        expectedPrice: expiring.price,
      }),
    );
    const expiringSent = listen(`hold:${expiring.id}`);
    const releasedSent = listen(`hold:${released.id}`);

    jest.advanceTimersByTime(60_000);
    market.releaseHold(released.id);
    jest.advanceTimersByTime(19 * 60_000);

    const statuses = (sent: { data: unknown }[]) =>
      sent.map((each) => HoldSchema.parse(each.data).status);
    expect(statuses(releasedSent)).toEqual(['released']);
    expect(statuses(expiringSent)).toEqual(['expired']);
  });
  test('sends a hold that is no longer active as soon as someone listens', () => {
    const active = holdQuietAc115('k1');
    const released = heldOf(
      market.placeHold({
        key: 'k2',
        offerId: active.offerId,
        fareId: 'standard',
        expectedPrice: active.price,
      }),
    );
    market.releaseHold(released.id);

    expect(listen(`hold:${active.id}`)).toEqual([]);
    expect(listen(`hold:${released.id}`)).toEqual([
      { at: NOW.getTime(), data: { ...released, status: 'released' } },
    ]);
  });
});

describe('saved flights', () => {
  /** AC 115, WS 701 and PD 2391 saved a second apart, and the time moved on a second more. */
  function savedInTurn() {
    const [ac115, ws701, pd2391] = ['AC 115', 'WS 701', 'PD 2391'].map((flightNumber) => {
      const offer = offerOf(torontoToVancouver, flightNumber);
      market.save(offer.id);
      jest.advanceTimersByTime(1_000);
      return offer;
    });
    if (!ac115 || !ws701 || !pd2391) throw new Error('Three flights were saved.');
    return { ac115, ws701, pd2391 };
  }

  test('saves an offer with its current Basic price', () => {
    const offer = offerOf(torontoToVancouver, 'AC 115');

    expect(market.save(offer.id)).toBe('saved');

    expect(market.saved('CAD')).toEqual([
      {
        offer,
        savedPrice: { amount: 38900, currency: 'CAD' },
        savedAt: '2026-12-20T14:12:00.000Z',
      },
    ]);
  });

  test('saves no offer the market never made', () => {
    expect(market.save('YYZ-YVR.2027-01-15.AC999.1.economy')).toBe('not-found');
    expect(market.saved('CAD')).toEqual([]);
  });
  test('keeps the first saved price when an offer is saved again', () => {
    const offers = offersOf(torontoToVancouver);
    for (const offer of offers) market.save(offer.id);
    const moved = () =>
      offers.find((offer) => market.offer(offer.id, 'CAD')?.price.amount !== offer.price.amount);
    for (let tries = 0; tries < 720 && !moved(); tries++) jest.advanceTimersByTime(5_000);
    const offer = moved();

    market.save(offer?.id ?? '');

    const savedAgain = market.saved('CAD').find((each) => each.offer.id === offer?.id);
    expect(savedAgain?.savedPrice).toEqual(offer?.price);
    expect(savedAgain?.offer.price).not.toEqual(offer?.price);
  });
  test('lists saved flights newest first in the requested currency', () => {
    const ac115 = offerOf(torontoToVancouver, 'AC 115');
    const ws701 = offerOf(torontoToVancouver, 'WS 701');
    market.save(ac115.id);
    jest.advanceTimersByTime(1_000);
    market.save(ws701.id);

    const saved = market.saved('USD');

    expect(saved.map(({ offer, savedPrice, savedAt }) => [offer.id, savedPrice, savedAt])).toEqual([
      [ws701.id, { amount: 24966, currency: 'USD' }, '2026-12-20T14:12:01.000Z'],
      [ac115.id, { amount: 28397, currency: 'USD' }, '2026-12-20T14:12:00.000Z'],
    ]);
    expect(saved.map(({ offer }) => offer.price)).toEqual([
      { amount: 24966, currency: 'USD' },
      { amount: 28397, currency: 'USD' },
    ]);
  });
  test('removes a saved flight, also one that was never saved', () => {
    const ac115 = offerOf(torontoToVancouver, 'AC 115');
    const ws701 = offerOf(torontoToVancouver, 'WS 701');
    market.save(ac115.id);

    market.unsave(ac115.id);
    market.unsave(ws701.id);

    expect(market.saved('CAD')).toEqual([]);
  });
  test('watches saved offers', () => {
    const offerId = offerOf(torontoToVancouver, 'AC 115').id;
    market.close();
    market = createMarket();
    market.save(offerId);
    const changes = listen(`offer:${offerId}:CAD`);

    jest.advanceTimersByTime(15_000);

    expect(changes.length).toBeGreaterThan(0);
    expect(OfferSchema.parse(changes[0]?.data).version).toBe(1);
  });

  test('puts a removed flight back in its place with its first saved price and time', () => {
    const { ac115, ws701, pd2391 } = savedInTurn();
    market.unsave(ws701.id);

    expect(market.restore(ws701.id)).toBe('saved');

    const saved = market.saved('CAD');
    expect(saved.map(({ offer }) => offer.id)).toEqual([pd2391.id, ws701.id, ac115.id]);
    expect(saved[1]).toMatchObject({
      savedPrice: { amount: 34200, currency: 'CAD' },
      savedAt: '2026-12-20T14:12:01.000Z',
    });
  });

  test('restores a flight that is still saved without a change', () => {
    savedInTurn();
    const before = market.saved('CAD');

    expect(market.restore(before[1]?.offer.id ?? '')).toBe('saved');

    expect(market.saved('CAD')).toEqual(before);
  });

  test('restores no flight that was never saved', () => {
    const ac115 = offerOf(torontoToVancouver, 'AC 115');

    expect(market.restore(ac115.id)).toBe('not-found');
    expect(market.saved('CAD')).toEqual([]);
  });

  test('saves a removed flight as new, first in the list', () => {
    const { ac115, ws701, pd2391 } = savedInTurn();
    market.unsave(ac115.id);

    market.save(ac115.id);

    const saved = market.saved('CAD');
    expect(saved.map(({ offer }) => offer.id)).toEqual([ac115.id, pd2391.id, ws701.id]);
    expect(saved[0]?.savedAt).toBe('2026-12-20T14:12:03.000Z');
  });
});

describe('saved channels', () => {
  const ac115 = (adults: number) => `YYZ-YVR.2027-01-15.AC115.${adults}.economy`;
  /** Changes AC 115 without waiting for the market: a hold takes one of its 4 seats. */
  const changeAc115 = () =>
    heldOf(
      market.placeHold({
        key: 'k1',
        offerId: ac115(1),
        fareId: 'standard',
        expectedPrice: { amount: 45500, currency: 'CAD' },
      }),
    );

  test('sends each change of a saved offer in the currency of the channel', () => {
    market.save(ac115(1));
    const sent = listen('saved:USD');

    changeAc115();

    expect(sent.map((each) => each.data)).toEqual([market.offer(ac115(1), 'USD')]);
    expect(OfferSchema.parse(sent[0]?.data)).toMatchObject({ seatsLeft: 3, version: 1 });
  });

  test('sends a flight saved for one and for two adults as two offers', () => {
    market.save(ac115(1));
    market.save(ac115(2));
    const sent = listen('saved:CAD');

    changeAc115();

    expect(sent.map((each) => OfferSchema.parse(each.data).id)).toEqual([ac115(1), ac115(2)]);
  });

  test('sends nothing for an offer that is not saved, or no longer', () => {
    offersOf(torontoToVancouver);
    market.save(ac115(1));
    market.unsave(ac115(1));
    const sent = listen('saved:CAD');

    changeAc115();

    expect(sent).toEqual([]);
  });

  test('sends a new listener the saved offers that changed, as they stand now', () => {
    changeAc115();
    market.save(ac115(1));
    market.save('YYZ-YVR.2027-01-15.WS701.1.economy');

    const sent = listen('saved:CAD');

    expect(sent.map((each) => each.data)).toEqual([market.offer(ac115(1), 'CAD')]);
  });

  test('sends the changes of a restored flight again', () => {
    market.save(ac115(1));
    market.unsave(ac115(1));
    market.restore(ac115(1));
    const sent = listen('saved:CAD');

    changeAc115();

    expect(sent).toHaveLength(1);
  });
});
