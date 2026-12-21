// The Saved tab and the tab bar when the device's first language is French (docs/specs/saved.md, rule 15).

import { channelOf } from '@travel-app/contract';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { phone } from '@/test/fake-notifications';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { pressNativeButton } from '@/test/native-controls';
import { ac115, ac115At } from '@/test/offers';

import { fakeSavedApi } from './test/fake-saved-api';
import { savedAt, serveSaved } from './test/saved-flights';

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

test('removes a flight and offers to undo it in French', async () => {
  fakeSavedApi({ flights: [savedAt(ac115, 38900)], offers: [ac115] });
  await renderRouter('./src/app', { initialUrl: '/saved' });
  await screen.findByText('Prix inchangé');

  await pressNativeButton(`remove ${ac115.id}`);

  expect(await screen.findByText('Aucun vol enregistré')).toBeOnTheScreen();
  expect(screen.getByText('Retiré : Toronto → Vancouver')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Annuler' })).toBeOnTheScreen();
});

test('names the tabs in French', async () => {
  serveSaved();
  await renderRouter('./src/app', { initialUrl: '/saved' });

  // The tab bar is the system's: its labels are props of native views.
  const shown = JSON.stringify(screen.toJSON());
  for (const label of ['Recherche', 'Enregistrés', 'Réglages']) {
    expect(shown).toContain(`"title":"${label}"`);
  }
  expect(shown).not.toContain('"title":"Search"');
});

test('tells of a cheaper flight in French', async () => {
  phone.setPermission('granted');
  const socketServer = fakeSocketServer();
  serveSaved(savedAt(ac115At(41200, 1), 40100));
  await renderRouter('./src/app', { initialUrl: '/search' });
  await waitFor(() => expect(socketServer.received).toHaveLength(1));

  await act(() => socketServer.send(channelOf.saved('CAD'), ac115At(38900, 2)));

  await waitFor(() =>
    expect(phone.shown()).toEqual([
      {
        title: 'Prix en baisse',
        body: `Toronto → Vancouver, ven. 15 janv. : maintenant 389${nbsp}$, soit 12${nbsp}$ de moins qu’à l’enregistrement.`,
      },
    ]),
  );
});
