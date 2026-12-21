// The Saved tab (docs/specs/saved.md, rules 6–8).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { PlatformColor } from 'react-native';

import { ac115, ws701 } from '@/test/offers';
import { unavailable } from '@/test/server';

import { answerSaved, flightNumbersShown, row, savedAt, serveSaved } from './test/saved-flights';

const openSaved = () => renderRouter('./src/app', { initialUrl: '/saved' });

test('lists a saved flight with its trip, its price now and the change since it was saved', async () => {
  const asked = serveSaved(savedAt(ac115, 40100));

  await openSaved();

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
  for (const text of ['Fri, Jan 15 · 1 adult · Economy', 'AC 115 · 8:00 a.m.', '$389']) {
    expect(row(ac115).getByText(text)).toBeOnTheScreen();
  }
  expect(row(ac115).getByText('↓ $12 since saved')).toHaveStyle({
    color: PlatformColor('systemGreen'),
  });
  expect(asked).toEqual(['CAD']);
});

test('shows a price that went up since the flight was saved in red', async () => {
  serveSaved(savedAt(ac115, 37100));

  await openSaved();

  expect(await screen.findByText('↑ $18 since saved')).toHaveStyle({
    color: PlatformColor('systemRed'),
  });
});

test('says when the price is the same as saved', async () => {
  serveSaved(savedAt(ac115, 38900));

  await openSaved();

  expect(await screen.findByText('Same as saved')).toBeOnTheScreen();
});

test('shows a sold-out saved flight without a price', async () => {
  serveSaved(savedAt({ ...ac115, seatsLeft: 0, status: 'sold-out' }, 40100));

  await openSaved();

  expect(await screen.findByText('Sold out')).toBeOnTheScreen();
  expect(row(ac115).queryByText(/\$|saved/)).not.toBeOnTheScreen();
});

test('lists the flight saved last first, as the API does', async () => {
  serveSaved(savedAt(ac115, 38900), savedAt(ws701, 34200));

  await openSaved();

  await screen.findByText(/^AC 115/);
  expect(flightNumbersShown()).toEqual(['AC 115', 'WS 701']);
});

test('shows skeletons while the list loads', async () => {
  const { promise, resolve } = Promise.withResolvers<Response>();
  answerSaved(() => promise);

  await openSaved();
  expect(screen.getByLabelText('Loading saved flights')).toBeOnTheScreen();
  resolve(HttpResponse.json([savedAt(ac115, 38900)]));

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Loading saved flights')).not.toBeOnTheScreen();
});

test('tells how to save a flight when none is saved', async () => {
  serveSaved();

  await openSaved();

  expect(await screen.findByText('No saved flights yet')).toBeOnTheScreen();
  expect(screen.getByText('Tap the heart on a flight to follow its price')).toBeOnTheScreen();
});

test('loads the list again after a failure', async () => {
  answerSaved(unavailable);
  await openSaved();
  await screen.findByText("Couldn't load your saved flights");
  serveSaved(savedAt(ac115, 38900));

  await userEvent.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
});

test('shows no flights from an answer that breaks the contract', async () => {
  answerSaved(() => HttpResponse.json([{ offer: ac115 }]));

  await openSaved();

  expect(await screen.findByText("Couldn't load your saved flights")).toBeOnTheScreen();
});

test('asks for the list only once the tab is opened', async () => {
  const asked = serveSaved(savedAt(ac115, 38900));
  await renderRouter('./src/app', { initialUrl: '/search' });

  // The system's tab bar mounts every tab at the start.
  await act(() => new Promise(setImmediate));
  expect(asked).toEqual([]);
  await act(() => router.navigate('/saved'));

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
  expect(asked).toEqual(['CAD']);
});

/** Leaves the tab for long enough that its list is dropped, and comes back. */
async function leaveAndComeBack() {
  await act(() => router.navigate('/settings'));
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await act(() => router.navigate('/saved'));
}

test('shows skeletons, not flights to swipe, while the list loads again', async () => {
  jest.useFakeTimers();
  serveSaved(savedAt(ac115, 38900));
  await openSaved();
  await screen.findByText(/^AC 115/);
  answerSaved(() => new Promise(() => undefined));

  await leaveAndComeBack();

  expect(screen.getByLabelText('Loading saved flights')).toBeOnTheScreen();
  expect(flightNumbersShown()).toEqual([]);
});

test('offers to try again when the list can’t load on the way back', async () => {
  jest.useFakeTimers();
  serveSaved(savedAt(ac115, 38900));
  await openSaved();
  await screen.findByText(/^AC 115/);
  answerSaved(unavailable);

  await leaveAndComeBack();

  expect(await screen.findByText("Couldn't load your saved flights")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
});
