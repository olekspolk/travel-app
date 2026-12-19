// The offers screen when the device's first language is French (docs/specs/search.md, rule 21).

import { renderRouter, screen, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { server } from '@/test/server';

import { torontoToVancouver, torontoToVancouverLink } from './test-offers';

// The device's languages come from a native module: here, French first.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'fr', languageTag: 'fr-CA', regionCode: 'CA' }],
}));

// Intl's French puts a no-break space between an amount and its currency sign.
const nbsp = '\u00a0';

test('shows the offers in French', async () => {
  server.use(http.get(`${config.apiUrl}/api/offers`, () => HttpResponse.json(torontoToVancouver)));

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('AC 115');
  const ac = within(screen.getByLabelText(/^AC 115,/));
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
  expect(within(screen.getByLabelText(/^F8 641,/)).getByText('1 escale · YYC')).toBeOnTheScreen();
});
