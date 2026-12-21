// The saved flights in the currency the traveller picks (docs/specs/settings.md, rules 7–8).

import { userEvent } from '@testing-library/react-native';
import { channelOf } from '@travel-app/contract';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { Settings } from 'react-native';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { pressNativeButton } from '@/test/native-controls';
import { ac115, ac115InUsd } from '@/test/offers';
import { torontoToVancouverLink } from '@/test/searches';
import { pickUsDollars } from '@/test/settings';

import { fakeSavedApi } from './test/fake-saved-api';
import {
  answerSaved,
  emptyHeart,
  filledHeart,
  flightNumbersShown,
  heart,
  readyHeart,
  row,
  savedAt,
} from './test/saved-flights';

const inUsd = savedAt(ac115InUsd, 29273);

test('tells the change since saved in the new currency, kept live', async () => {
  const socketServer = fakeSocketServer();
  answerSaved((currency) =>
    HttpResponse.json([currency === 'USD' ? inUsd : savedAt(ac115, 40100)]),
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
  fakeSavedApi({ flights: [savedAt(ac115InUsd, 28397)], offers: [ac115InUsd] });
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
  const empty = await readyHeart(emptyHeart);
  api.holdBack();

  await userEvent.press(empty);

  expect(heart(filledHeart)).toBeOnTheScreen();
});
