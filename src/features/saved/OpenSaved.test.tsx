// Opening a saved flight inside the Saved tab (docs/specs/saved.md, rules 13–14, 16).

import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { delay, http, HttpResponse } from 'msw';

import { config } from '@/config';
import { pressNativeButton } from '@/test/native-controls';
import { ac115 } from '@/test/offers';
import { server } from '@/test/server';

import { fakeSavedApi } from './test/fake-saved-api';
import { answerSaved, savedAt } from './test/saved-flights';

const offerLink = `/saved/offers/${ac115.id}`;
const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });

test('a tapped flight opens in the Saved tab, and Back leads to the list', async () => {
  fakeSavedApi({ flights: [savedAt(ac115, 40100)], offers: [ac115] });
  await open('/saved');
  await screen.findByText(/^AC 115/);

  await pressNativeButton(`open ${ac115.id}`);

  expect(await screen.findByText('Hold for 20 min')).toBeOnTheScreen();
  expect(screen).toHavePathname(offerLink);
  await act(() => router.back());
  expect(screen).toHavePathname('/saved');
  expect(await screen.findByText('↓ $12 since saved')).toBeOnTheScreen();
});

test('the list stays loaded and live while a flight of it is open', async () => {
  fakeSavedApi({ offers: [ac115] });
  server.use(
    http.get(`${config.apiUrl}/api/offers/${ac115.id}`, async () => {
      await delay(50);
      return HttpResponse.json(ac115);
    }),
  );
  const asked = answerSaved(() => HttpResponse.json([savedAt(ac115, 40100)]));
  await open('/saved');
  await screen.findByText(/^AC 115/);

  await pressNativeButton(`open ${ac115.id}`);
  await screen.findByText('Hold for 20 min');
  await act(() => router.back());
  await screen.findByText('↓ $12 since saved');

  expect(asked).toHaveLength(1);
});

test('a link to a saved flight leaves the list to go back to', async () => {
  fakeSavedApi({ flights: [savedAt(ac115, 38900)], offers: [ac115] });
  await open(offerLink);
  await screen.findByText('Hold for 20 min');

  await act(() => router.back());

  expect(screen).toHavePathname('/saved');
});

test.each([
  ['the drop', savedAt(ac115, 40100), '$389, down $12 since saved'],
  ['the rise', savedAt(ac115, 37100), '$389, up $18 since saved'],
  ['no change', savedAt(ac115, 38900), '$389, Same as saved'],
  ['no price', savedAt({ ...ac115, seatsLeft: 0, status: 'sold-out' }, 40100), 'Sold out'],
])('VoiceOver reads a saved flight as one button with %s', async (_what, flight, ending) => {
  fakeSavedApi({ flights: [flight], offers: [ac115] });
  await open('/saved');
  await screen.findByText(/^AC 115/);

  const label = `Toronto → Vancouver, Fri, Jan 15 · 1 adult · Economy, AC 115 · 8:00 a.m., ${ending}`;
  expect(screen.getByTestId(`open ${ac115.id}`)).toHaveProp(
    'modifiers',
    expect.arrayContaining([expect.objectContaining({ label })]),
  );
});
