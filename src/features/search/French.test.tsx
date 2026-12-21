// The search screens when the device's first language is French (docs/specs/search.md, rule 21).

import { renderRouter, screen } from 'expo-router/testing-library';

import { answerSearches, torontoToVancouverLink } from '@/test/searches';

import { card } from './test/offer-cards';

// The device's languages come from a native module: here, French first.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'fr', languageTag: 'fr-CA', regionCode: 'CA' }],
}));

// Intl's French puts a no-break space between an amount and its currency sign.
const nbsp = '\u00a0';

test('shows the date of the form in French', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  // SwiftUI draws the date itself, in the locale it is given.
  expect(screen.getByTestId('search-date')).toHaveProp('modifiers', [
    expect.objectContaining({ key: 'locale', value: 'fr_CA' }),
  ]);
});

test('shows the offers in French', async () => {
  answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('AC 115');
  const ac = card('AC 115');
  for (const text of [
    '8 h 00',
    '10 h 25',
    '5 h 25',
    'Direct',
    '4 places restantes',
    `389${nbsp}$`,
  ]) {
    expect(ac.getByText(text)).toBeOnTheScreen();
  }
  expect(screen.getByText('ven. 15 janv. · 1 adulte · Économie')).toBeOnTheScreen();
  expect(card('F8 641').getByText('1 escale · YYC')).toBeOnTheScreen();
});
