// The market's behaviour, from docs/specs/mock-api.md. Each todo becomes a test, then code, one at a time.

import type { SearchQuery } from '@contrail/contract';

import { createMarket, type Market } from './market';

// Today is 2026-12-20 at every airport in these tests (noon in Toronto).
const NOW = new Date('2026-12-20T17:00:00Z');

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
  test('returns at most 10 airports', () => {
    expect(market.airports('international')).toHaveLength(10);
  });
  test('returns no airports for a query shorter than 2 characters', () => {
    expect(market.airports('y')).toEqual([]);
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
        to: 'YVR',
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
  test.todo('finds an offer by its id without a search');
  test.todo('finds no offer for an unknown id');
});

describe('market', () => {
  test.todo('changes watched offers every 5 to 15 seconds');
  test.todo('leaves offers nobody searched for or saved unchanged');
  test.todo('moves a Basic price by 3 to 8 percent, rounded to the whole dollar');
  test.todo('keeps Standard and Flex at their difference to Basic');
  test.todo('keeps a price within 50 to 200 percent of its starting price');
  test.todo('marks an offer sold out when its last seat goes');
  test.todo('adds 1 to the version of a changed offer');
  test.todo('sends a changed offer on its search channels and its offer channel in each currency');
});

describe('holds', () => {
  test.todo('holds a fare at its current price for 20 minutes');
  test.todo('sets aside a seat per adult while a hold is active');
  test.todo('returns the same hold for a repeated idempotency key');
  test.todo('refuses an idempotency key reused for another request');
  test.todo('refuses a hold at a price that is no longer current');
  test.todo('refuses a hold when too few seats are left');
  test.todo('keeps the held price while the market moves the offer');
  test.todo('expires a hold after 20 minutes and gives its seats back');
  test.todo('releases an active hold and gives its seats back');
  test.todo('sends a hold on its channel when its status changes');
  test.todo('sends a hold that is no longer active as soon as someone listens');
});

describe('saved flights', () => {
  test.todo('saves an offer with its current Basic price');
  test.todo('keeps the first saved price when an offer is saved again');
  test.todo('lists saved flights newest first in the requested currency');
  test.todo('removes a saved flight, also one that was never saved');
  test.todo('watches saved offers');
});
