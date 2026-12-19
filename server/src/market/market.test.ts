// The market's behaviour, from docs/specs/mock-api.md. Each todo becomes a test, then code, one at a time.

import { createMarket, type Market } from './market';

let market: Market;
beforeEach(() => {
  market = createMarket();
});
afterEach(() => {
  market.close();
});

const codes = (airports: { code: string }[]) => airports.map((airport) => airport.code);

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
  test.todo('lists the offers of a search by departure time');
  test.todo('gives departure and arrival in the local time and time zone of each airport');
  test.todo('gives a flight with a stop one segment per flight');
  test.todo('prices Basic, Standard and Flex for one adult in CAD');
  test.todo('converts each fare to USD on its own, rounding half up to the cent');
  test.todo('prices fares for all adults');
  test.todo('prices premium economy and business from the economy price');
  test.todo('returns the same search id and flights for the same search');
  test.todo('returns no offers more than 330 days ahead');
  test.todo('rejects a search from and to the same airport');
  test.todo('rejects a search for an unknown airport');
  test.todo('rejects a date before today at the origin airport');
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
