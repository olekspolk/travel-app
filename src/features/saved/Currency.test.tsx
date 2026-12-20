// The saved flights in the currency the traveller picks (docs/specs/settings.md, rules 7–8).

import { channelOf, type SavedFlight } from '@contrail/contract';
import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { Settings } from 'react-native';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { pressNativeButton } from '@/test/native-controls';
import { ac115, ac115InUsd } from '@/test/offers';
import { torontoToVancouverLink } from '@/test/searches';
import { pickUsDollars } from '@/test/settings';

import { fakeSavedApi } from './fake-saved-api';
import { answerSaved, flightNumbersShown, row, savedAt } from './test-saved';

const inUsd: SavedFlight = {
  ...savedAt(ac115InUsd, 29273),
  savedPrice: { amount: 29273, currency: 'USD' },
};

test('tells the change since saved in the new currency, kept live', async () => {
  const socketServer = fakeSocketServer();
  const asked = answerSaved(() =>
    HttpResponse.json([asked.at(-1) === 'USD' ? inUsd : savedAt(ac115, 40100)]),
  );
  await renderRouter('./src/app', { initialUrl: '/saved' });
  expect(await screen.findByText('↓ $12 since saved')).toBeOnTheScreen();

  await pickUsDollars();
  await act(() => router.navigate('/saved'));

  expect(await screen.findByText('↓ US$8.76 since saved')).toBeOnTheScreen();
  expect(row(ac115).getByText('US$283.97')).toBeOnTheScreen();
  await waitFor(() =>
    expect(socketServer.received).toContainEqual({
      type: 'subscribe',
      channel: channelOf.saved('USD'),
    }),
  );
});

test('removes a flight, and puts it back, in US dollars', async () => {
  Settings.set({ currency: 'USD' });
  fakeSavedApi({ flights: [{ ...inUsd, savedPrice: ac115InUsd.price }], offers: [ac115InUsd] });
  await renderRouter('./src/app', { initialUrl: '/saved' });
  await screen.findByText(/^AC 115/);

  await pressNativeButton(`remove ${ac115.id}`);
  await waitFor(() => expect(flightNumbersShown()).toEqual([]));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled());
  await userEvent.press(screen.getByRole('button', { name: 'Undo' }));

  await waitFor(() => expect(flightNumbersShown()).toEqual(['AC 115']));
});

test('fills the heart at once in US dollars too', async () => {
  Settings.set({ currency: 'USD' });
  const api = fakeSavedApi({ offers: [ac115InUsd] });
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  await screen.findByText('AC 115');
  const empty = await screen.findByRole('button', { name: 'Save AC 115' });
  await waitFor(() => expect(empty).toBeEnabled());
  api.holdBack();

  await userEvent.press(empty);

  expect(await screen.findByRole('button', { name: 'Remove AC 115 from saved' })).toBeOnTheScreen();
});
