// The offer and the review when the device's first language is French (docs/specs/offer.md, rule 23).

import { renderRouter, screen, within } from 'expo-router/testing-library';

import { ac115 } from '@/test/offers';

import { holdOfAc115, linkTo, serveHold, serveOffer } from './test-offer';

// The device's languages come from a native module: here, French first.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'fr', languageTag: 'fr-CA', regionCode: 'CA' }],
}));

// Intl's French puts a no-break space between an amount and its currency sign.
const nbsp = '\u00a0';

test('shows the offer in French', async () => {
  serveOffer();

  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });

  await screen.findByText('AC 115');
  for (const text of ['8 h 00', '10 h 25', '4 places restantes', 'Tarif']) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
  const bar = within(screen.getByTestId('hold-bar'));
  expect(bar.getByText(`455${nbsp}$`)).toBeOnTheScreen();
  expect(bar.getByRole('button', { name: 'Retenir 20 min' })).toBeEnabled();
});

test('shows the review in French', async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 20, 14, 12) });
  serveOffer();
  serveHold(holdOfAc115());

  await renderRouter('./src/app', { initialUrl: '/search/holds/h1' });

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
  expect(screen.getByText('ven. 15 janv. · 1 adulte · Économie')).toBeOnTheScreen();
  expect(screen.getByText('Jusqu’à 14 h 32')).toBeOnTheScreen();
});
