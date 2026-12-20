// The heart on an offer's card and screen (docs/specs/saved.md, rules 1–5).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115, ws701 } from '@/test/offers';
import { torontoToVancouverLink } from '@/test/searches';

import { fakeSavedApi } from './fake-saved-api';
import { flightNumbersShown, row, savedAt } from './test-saved';

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });

const emptyHeart = 'Save AC 115';
const filledHeart = 'Remove AC 115 from saved';
const heart = (name: string) => screen.getByRole('button', { name });

/** The heart once the saved flights have loaded: until then it can't be tapped. */
async function readyHeart(name: string) {
  await waitFor(() => expect(heart(name)).toBeEnabled());
  return heart(name);
}

// An alert is a native view: here, what the traveller would read in it.
beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
});

test('fills the hearts of saved offers only', async () => {
  fakeSavedApi({ flights: [savedAt(ac115, 38900)], offers: [ac115, ws701] });

  await open(torontoToVancouverLink);

  expect(await screen.findByRole('button', { name: filledHeart })).toBeOnTheScreen();
  expect(heart('Save WS 701')).toBeOnTheScreen();
});

test('fills the heart before the API answers, with one request however often it is tapped', async () => {
  const api = fakeSavedApi({ offers: [ac115, ws701] });
  await open(torontoToVancouverLink);
  await screen.findByText('AC 115');
  const empty = await readyHeart(emptyHeart);
  const answer = api.holdBack();

  await userEvent.press(empty);
  await waitFor(() => expect(heart(filledHeart)).toBeDisabled());
  await userEvent.press(heart(filledHeart));
  answer();

  expect(await readyHeart(filledHeart)).toBeOnTheScreen();
  expect(api.changes).toEqual([`PUT ${ac115.id}`]);
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('empties a filled heart before the API answers', async () => {
  const api = fakeSavedApi({ flights: [savedAt(ac115, 38900)], offers: [ac115] });
  await open(torontoToVancouverLink);
  await screen.findByText('AC 115');
  const filled = await readyHeart(filledHeart);
  const answer = api.holdBack();

  await userEvent.press(filled);
  await waitFor(() => expect(heart(emptyHeart)).toBeDisabled());
  answer();

  expect(await readyHeart(emptyHeart)).toBeOnTheScreen();
  expect(api.changes).toEqual([`DELETE ${ac115.id}`]);
});

test.each([
  { what: 'save', flights: [], name: emptyHeart, alert: "Couldn't save the flight" },
  {
    what: 'remove',
    flights: [savedAt(ac115, 38900)],
    name: filledHeart,
    alert: "Couldn't remove the flight",
  },
])(
  'puts the heart back and says so when the API fails to $what',
  async ({ flights, name, alert }) => {
    const api = fakeSavedApi({ flights, offers: [ac115] });
    await open(torontoToVancouverLink);
    await screen.findByText('AC 115');
    const before = await readyHeart(name);
    api.setDown(true);

    await userEvent.press(before);

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith(alert));
    expect(await readyHeart(name)).toBeOnTheScreen();
  },
);

test('loads the saved flights again when their loading failed, before anything is saved', async () => {
  const api = fakeSavedApi({ flights: [savedAt(ac115, 38900)], offers: [ac115] });
  api.setDown(true);
  await open(torontoToVancouverLink);
  await screen.findByText('AC 115');
  const unknown = await readyHeart(emptyHeart);
  api.setDown(false);

  await userEvent.press(unknown);

  expect(await screen.findByRole('button', { name: filledHeart })).toBeOnTheScreen();
  expect(api.changes).toEqual([]);
});

test('keeps the heart filled when a list asked for before the tap arrives after it', async () => {
  jest.useFakeTimers();
  const socketServer = fakeSocketServer();
  const api = fakeSavedApi({ offers: [ac115] });
  await open(torontoToVancouverLink);
  await screen.findByText('Live');
  await readyHeart(emptyHeart);
  // The connection comes back, and the list asked for then is slow to arrive.
  await act(() => socketServer.goDown());
  await screen.findByText('Reconnecting…');
  const answerOldList = api.holdBack();
  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));
  await screen.findByText('Live');
  const letThrough = api.holdBack();
  letThrough();

  await userEvent.setup({ advanceTimers: jest.advanceTimersByTime }).press(heart(emptyHeart));
  await readyHeart(filledHeart);
  const answerNewList = api.holdBack();
  answerOldList();
  await act(() => jest.advanceTimersByTimeAsync(100));

  expect(heart(filledHeart)).toBeOnTheScreen();
  answerNewList();
});

test('shows a flight just saved first in the Saved tab, before the API answers', async () => {
  // Saved a year ahead of this phone, whose clock is wrong.
  const flights = [savedAt(ws701, 34200, '2099-12-19T14:12:00.000Z')];
  const api = fakeSavedApi({ flights, offers: [ac115, ws701] });
  await open(torontoToVancouverLink);
  await screen.findByText('AC 115');
  const empty = await readyHeart(emptyHeart);
  api.holdBack();

  await userEvent.press(empty);
  await act(() => router.navigate('/saved'));

  await waitFor(() => expect(flightNumbersShown()).toEqual(['AC 115', 'WS 701']));
  expect(row(ac115).getByText('Same as saved')).toBeOnTheScreen();
});

test('saves the offer from its own screen, and its card in the search shows it', async () => {
  const api = fakeSavedApi({ offers: [ac115] });
  await open(torontoToVancouverLink);
  await userEvent.press(await screen.findByLabelText(/^AC 115,/));
  await screen.findByText('Hold for 20 min');

  await userEvent.press(await readyHeart(emptyHeart));
  await screen.findByRole('button', { name: filledHeart });
  await act(() => router.back());

  expect(await screen.findByLabelText(/^AC 115,/)).toBeOnTheScreen();
  expect(await readyHeart(filledHeart)).toBeOnTheScreen();
  expect(api.changes).toEqual([`PUT ${ac115.id}`]);
});
