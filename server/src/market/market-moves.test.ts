// How one change moves a price (docs/specs/mock-api.md, rule 12 and its examples). The market's
// tests cover when and what it changes; the size of a move is random there, so its examples are here.

import { movePrice } from './market-moves';

test('moves a price by a percentage, rounded to the whole dollar', () => {
  expect(movePrice(38900, 5, 38900)).toBe(40800);
  expect(movePrice(38900, -8, 38900)).toBe(35800);
});

test('keeps a price within 50 to 200 percent of its starting price', () => {
  expect(movePrice(76000, 8, 38900)).toBe(77800);
  expect(movePrice(20000, -8, 38900)).toBe(19500);
});
