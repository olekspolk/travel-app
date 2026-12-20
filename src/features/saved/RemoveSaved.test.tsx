// Removing a saved flight by a swipe, and Undo (docs/specs/saved.md, rules 10–12).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import type { Offer } from '@contrail/contract';
import { pressNativeButton } from '@/test/native-controls';
import { ac115, pd2391, ws701 } from '@/test/offers';

import { fakeSavedApi } from './fake-saved-api';
import { flightNumbersShown, row, savedAt } from './test-saved';

const swipeAway = (offer: Offer) => pressNativeButton(`remove ${offer.id}`);
const undo = () => screen.getByRole('button', { name: 'Undo' });
const bar = 'Removed Toronto → Vancouver';

/** The Saved tab with AC 115 between two others, saved at $401. */
async function openSaved(
  flights = [
    savedAt(ws701, 34200, '2026-12-19T15:00:00.000Z'),
    savedAt(ac115, 40100, '2026-12-19T14:00:00.000Z'),
    savedAt(pd2391, 41800, '2026-12-19T13:00:00.000Z'),
  ],
) {
  const api = fakeSavedApi({ flights, offers: [ac115, pd2391, ws701] });
  await renderRouter('./src/app', { initialUrl: '/saved' });
  await screen.findByText(/^AC 115/);
  return api;
}

beforeEach(() => {
  // An alert is a native view: here, what the traveller would read in it.
  jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
});

test('takes a removed flight off the list before the API answers', async () => {
  const api = await openSaved();
  const answer = api.holdBack();

  await swipeAway(ac115);

  await waitFor(() => expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']));
  expect(screen.getByText(bar)).toBeOnTheScreen();
  expect(undo()).toBeDisabled();
  answer();
  await waitFor(() => expect(undo()).toBeEnabled());
  expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']);
  expect(api.changes).toEqual([`DELETE ${ac115.id}`]);
});

test('puts the flight back and says so when removing it fails', async () => {
  const api = await openSaved();
  api.setDown(true);

  await swipeAway(ac115);

  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Couldn't remove the flight"));
  expect(flightNumbersShown()).toEqual(['WS 701', 'AC 115', 'PD 2391']);
  expect(screen.queryByText(bar)).not.toBeOnTheScreen();
});

test('Undo puts the flight back in its place with its first saved price', async () => {
  const api = await openSaved();
  await swipeAway(ac115);
  await waitFor(() => expect(undo()).toBeEnabled());
  const answer = api.holdBack();

  await userEvent.press(undo());

  await waitFor(() => expect(flightNumbersShown()).toEqual(['WS 701', 'AC 115', 'PD 2391']));
  expect(row(ac115).getByText('↓ $12 since saved')).toBeOnTheScreen();
  expect(screen.queryByText(bar)).not.toBeOnTheScreen();
  answer();
  await waitFor(() => expect(screen.getByTestId(`remove ${ac115.id}`)).toBeOnTheScreen());
  expect(flightNumbersShown()).toEqual(['WS 701', 'AC 115', 'PD 2391']);
  expect(api.changes).toEqual([`DELETE ${ac115.id}`, `POST ${ac115.id}/restore`]);
});

test('leaves the flight removed and says so when Undo fails', async () => {
  const api = await openSaved();
  await swipeAway(ac115);
  await waitFor(() => expect(undo()).toBeEnabled());
  api.setDown(true);

  await userEvent.press(undo());

  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith("Couldn't put the flight back"));
  expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']);
});

test('shows Undo for the flight removed last, for 5 seconds', async () => {
  jest.useFakeTimers();
  await openSaved([
    savedAt(ac115, 38900),
    savedAt(
      { ...ws701, segments: ws701.segments.map((each) => ({ ...each, toCity: 'Victoria' })) },
      34200,
    ),
  ]);
  await swipeAway(ac115);
  await waitFor(() => expect(undo()).toBeEnabled());
  await act(() => jest.advanceTimersByTimeAsync(3_000));

  await swipeAway(ws701);
  await waitFor(() => expect(undo()).toBeEnabled());
  // The first flight's 5 seconds are over, the second's are not.
  await act(() => jest.advanceTimersByTimeAsync(4_000));
  expect(screen.getByText('Removed Toronto → Victoria')).toBeOnTheScreen();
  expect(screen.queryByText(bar)).not.toBeOnTheScreen();
  await act(() => jest.advanceTimersByTimeAsync(1_000));

  expect(screen.queryByText(/^Removed/)).not.toBeOnTheScreen();
});

test('offers Undo when the last flight was removed', async () => {
  await openSaved([savedAt(ac115, 38900)]);

  await swipeAway(ac115);

  expect(await screen.findByText('No saved flights yet')).toBeOnTheScreen();
  await waitFor(() => expect(undo()).toBeEnabled());
  await userEvent.press(undo());
  await waitFor(() => expect(flightNumbersShown()).toEqual(['AC 115']));
});

test('offers no second change of a flight while the first is on its way', async () => {
  const api = await openSaved();
  await swipeAway(ac115);
  await waitFor(() => expect(undo()).toBeEnabled());
  api.holdBack();

  await userEvent.press(undo());

  await screen.findByText(/^AC 115/);
  expect(screen.queryByTestId(`remove ${ac115.id}`)).not.toBeOnTheScreen();
  expect(screen.getByTestId(`remove ${ws701.id}`)).toBeOnTheScreen();
});

test('Undo still waits for the answer when the traveller leaves the tab and comes back', async () => {
  const api = await openSaved();
  const answerRemoval = api.holdBack();
  await swipeAway(ac115);
  await waitFor(() => expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']));

  await act(() => router.navigate('/settings'));
  // Long enough for a list nobody shows to be dropped.
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  api.holdBack()();
  await act(() => router.navigate('/saved'));

  // Not even once a list asked for again would have arrived.
  await expect(waitFor(() => expect(undo()).toBeEnabled())).rejects.toThrow();
  expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']);
  answerRemoval();
  await waitFor(() => expect(undo()).toBeEnabled());
  expect(flightNumbersShown()).toEqual(['WS 701', 'PD 2391']);
});
