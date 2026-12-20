// The Saved tab and the tab bar when the device's first language is French (docs/specs/saved.md, rule 15).

import { renderRouter, screen } from 'expo-router/testing-library';

import { ac115 } from '@/test/offers';

import { savedAt, serveSaved } from './test-saved';

// The device's languages come from a native module: here, French first.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'fr', languageTag: 'fr-CA', regionCode: 'CA' }],
}));

// Intl's French puts a no-break space between an amount and its currency sign.
const nbsp = '\u00a0';

test('shows a saved flight in French', async () => {
  serveSaved(savedAt(ac115, 40100));

  await renderRouter('./src/app', { initialUrl: '/saved' });

  expect(await screen.findByText('ven. 15 janv. · 1 adulte · Économie')).toBeOnTheScreen();
  for (const text of ['AC 115 · 8 h 00', `389${nbsp}$`, `↓ 12${nbsp}$ depuis l’enregistrement`]) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
});

test('names the tabs in French', async () => {
  await renderRouter('./src/app', { initialUrl: '/saved' });

  // The tab bar is the system's: its labels are props of native views.
  const shown = JSON.stringify(screen.toJSON());
  for (const label of ['Recherche', 'Enregistrés', 'Réglages']) {
    expect(shown).toContain(`"title":"${label}"`);
  }
  expect(shown).not.toContain('"title":"Search"');
});
