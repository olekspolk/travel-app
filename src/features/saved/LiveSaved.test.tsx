// The Saved tab kept live by the market (docs/specs/saved.md, rule 9).

import { channelOf } from '@travel-app/contract';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115, ac115At, ws701 } from '@/test/offers';
import { unavailable } from '@/test/server';

import { answerSaved, flightNumbersShown, row, savedAt, serveSaved } from './test/saved-flights';

const channel = channelOf.saved('CAD');

async function openSavedListening() {
  const socketServer = fakeSocketServer();
  serveSaved(savedAt(ac115, 38900), savedAt(ws701, 34200));
  await renderRouter('./src/app', { initialUrl: '/saved' });
  await screen.findByText(/^AC 115/);
  await waitFor(() => expect(socketServer.received).toEqual([{ type: 'subscribe', channel }]));
  return socketServer;
}

test('updates a saved flight the market changes, still counting from its saved price', async () => {
  const socketServer = await openSavedListening();

  await act(() => socketServer.send(channel, ac115At(40700, 1)));

  expect(await row(ac115).findByText('$407')).toBeOnTheScreen();
  expect(row(ac115).getByText('↑ $18 since saved')).toBeOnTheScreen();
  expect(row(ws701).getByText('Same as saved')).toBeOnTheScreen();
});

test('says "Same as saved" again when the price comes back', async () => {
  const socketServer = await openSavedListening();

  await act(() => socketServer.send(channel, ac115At(40700, 1)));
  await row(ac115).findByText('$407');
  await act(() => socketServer.send(channel, ac115At(38900, 2)));

  expect(await row(ac115).findByText('Same as saved')).toBeOnTheScreen();
});

test('ignores a change older than the flight shown, and a message that is no offer', async () => {
  const socketServer = await openSavedListening();

  await act(() => socketServer.send(channel, ac115At(40700, 2)));
  await row(ac115).findByText('$407');
  await act(() => socketServer.send(channel, ac115At(37700, 1)));
  await act(() => socketServer.send(channel, { id: ac115.id, price: 1 }));
  await act(() => socketServer.send(channel, { ...ws701, status: 'sold-out', version: 1 }));

  expect(await row(ws701).findByText('Sold out')).toBeOnTheScreen();
  expect(row(ac115).getByText('$407')).toBeOnTheScreen();
});

test('loads the list again after the connection comes back', async () => {
  jest.useFakeTimers();
  const socketServer = await openSavedListening();

  await act(() => socketServer.goDown());
  serveSaved(savedAt(ac115At(40700, 5), 38900));
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));

  expect(await row(ac115).findByText('$407')).toBeOnTheScreen();
  expect(flightNumbersShown()).toEqual(['AC 115']);
});

test('keeps a change newer than the list loaded again', async () => {
  jest.useFakeTimers();
  const socketServer = await openSavedListening();
  await act(() => socketServer.send(channel, ac115At(40700, 2)));
  await row(ac115).findByText('$407');

  await act(() => socketServer.goDown());
  answerSaved(() => HttpResponse.json([savedAt(ac115At(37700, 1), 38900)]));
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await waitFor(() => expect(flightNumbersShown()).toEqual(['AC 115']));

  expect(row(ac115).getByText('$407')).toBeOnTheScreen();
});

test('stays on the list when loading it again fails', async () => {
  jest.useFakeTimers();
  const socketServer = await openSavedListening();

  await act(() => socketServer.goDown());
  const asked = answerSaved(unavailable);
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await waitFor(() => expect(asked).toHaveLength(1));
  await act(() => jest.advanceTimersByTimeAsync(500));

  expect(flightNumbersShown()).toEqual(['AC 115', 'WS 701']);
});

test('stops listening while another tab is shown', async () => {
  const socketServer = await openSavedListening();

  await act(() => router.navigate('/search'));

  await waitFor(() => expect(socketServer.openConnections()).toBe(0));
});
