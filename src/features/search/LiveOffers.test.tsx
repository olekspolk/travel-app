// The offers screen kept live by the market (docs/specs/search.md, rules 13, 16–18).

import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { PlatformColor } from 'react-native';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115 } from '@/test/offers';

import { channelOf, type Offer } from '@contrail/contract';

import {
  answerSearches,
  card,
  flightNumbersShown,
  torontoToVancouver,
  torontoToVancouverLink,
} from './test-offers';

const channel = channelOf.search(torontoToVancouver.searchId);

const ac115At = (amount: number, version: number): Offer => ({
  ...ac115,
  price: { amount, currency: 'CAD' },
  version,
});

async function openOffersListening() {
  const socketServer = fakeSocketServer();
  answerSearches();
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  await screen.findByText('AC 115');
  await screen.findByText('Live');
  return socketServer;
}

test('shows no price change before the market moves', async () => {
  await openOffersListening();

  expect(card('AC 115').queryByText(/[↑↓]/)).not.toBeOnTheScreen();
});

test('updates an offer the market changes, with its price change', async () => {
  const socketServer = await openOffersListening();

  await act(() => socketServer.send(channel, ac115At(37700, 1)));

  expect(await card('AC 115').findByText('$377')).toBeOnTheScreen();
  expect(card('AC 115').getByText('↓ $12')).toHaveStyle({ color: PlatformColor('systemGreen') });
  expect(screen.getByLabelText(/^AC 115,.*, \$377, down \$12$/)).toBeOnTheScreen();
});

test('ignores a change older than the offer shown', async () => {
  const socketServer = await openOffersListening();

  await act(() => socketServer.send(channel, ac115At(40100, 2)));
  await card('AC 115').findByText('$401');
  await act(() => socketServer.send(channel, ac115At(37700, 1)));
  await act(() => socketServer.send(channel, { ...ac115At(40100, 3), seatsLeft: 3 }));

  expect(await card('AC 115').findByText('3 seats left')).toBeOnTheScreen();
  expect(card('AC 115').getByText('$401')).toBeOnTheScreen();
  expect(card('AC 115').getByText('↑ $12')).toHaveStyle({ color: PlatformColor('systemRed') });
});

test('ignores a message that is not an offer', async () => {
  const socketServer = await openOffersListening();

  await act(() => socketServer.send(channel, { id: ac115.id, price: 1 }));
  await act(() => socketServer.send(channel, { ...ac115At(40100, 1), seatsLeft: 3 }));

  expect(await card('AC 115').findByText('3 seats left')).toBeOnTheScreen();
});

test('shows an offer the market sells out as sold out', async () => {
  const socketServer = await openOffersListening();

  await act(() =>
    socketServer.send(channel, { ...ac115, seatsLeft: 0, status: 'sold-out', version: 1 }),
  );

  expect(await card('AC 115').findByText('Sold out')).toBeOnTheScreen();
});

test('orders the offers again when a change moves one', async () => {
  const socketServer = await openOffersListening();

  await act(() => socketServer.send(channel, ac115At(33000, 1)));

  await card('AC 115').findByText('$330');
  expect(flightNumbersShown()).toEqual(['AC 115', 'WS 701', 'PD 2391', 'F8 641']);
});

test('says it is reconnecting while the connection is down', async () => {
  const socketServer = await openOffersListening();

  await act(() => socketServer.goDown());

  expect(await screen.findByText('Reconnecting…')).toBeOnTheScreen();
  expect(screen.queryByText('Live')).not.toBeOnTheScreen();
});

test('loads the search again after the connection comes back, keeping the price change', async () => {
  jest.useFakeTimers();
  const socketServer = await openOffersListening();

  await act(() => socketServer.goDown());
  await screen.findByText('Reconnecting…');
  answerSearches(() => HttpResponse.json({ ...torontoToVancouver, offers: [ac115At(40100, 3)] }));
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));

  expect(await card('AC 115').findByText('$401')).toBeOnTheScreen();
  expect(card('AC 115').getByText('↑ $12')).toBeOnTheScreen();
  expect(screen.getByText('Live')).toBeOnTheScreen();
});

test('keeps a change newer than the search loaded again after the connection comes back', async () => {
  jest.useFakeTimers();
  const socketServer = await openOffersListening();
  await act(() => socketServer.send(channel, ac115At(40100, 2)));
  await card('AC 115').findByText('$401');

  await act(() => socketServer.goDown());
  await screen.findByText('Reconnecting…');
  const { promise: loadedAgain, resolve: answered } = Promise.withResolvers<void>();
  answerSearches(() => {
    answered();
    return HttpResponse.json(torontoToVancouver);
  });
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await act(() => loadedAgain);
  await screen.findByText('Live');

  expect(card('AC 115').getByText('$401')).toBeOnTheScreen();
});

test('keeps the offers shown when loading them again after a reconnect fails', async () => {
  jest.useFakeTimers();
  const socketServer = await openOffersListening();

  await act(() => socketServer.goDown());
  await screen.findByText('Reconnecting…');
  const searchesSent = answerSearches(() =>
    HttpResponse.json({ error: 'unavailable' }, { status: 503 }),
  );
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await waitFor(() => expect(searchesSent).toHaveLength(1));
  await act(() => jest.advanceTimersByTimeAsync(500));

  expect(screen.getByText('AC 115')).toBeOnTheScreen();
  expect(screen.queryByText("Couldn't load flights")).not.toBeOnTheScreen();
});

test('stops listening once the traveller leaves the offers', async () => {
  const socketServer = fakeSocketServer();
  answerSearches();
  await renderRouter('./src/app', { initialUrl: '/search' });
  await act(() => router.push(torontoToVancouverLink));
  await screen.findByText('Live');

  await act(() => router.back());

  await waitFor(() => expect(socketServer.openConnections()).toBe(0));
});
