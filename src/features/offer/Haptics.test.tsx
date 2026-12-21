// The taps the phone gives on the offer screen (docs/specs/settings.md, rule 10).

import { userEvent } from '@testing-library/react-native';
import { notificationAsync, NotificationFeedbackType, selectionAsync } from 'expo-haptics';
import { screen } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { Settings } from 'react-native';

import { unavailable } from '@/test/server';

import { answerHolding, makeHold, open, pressHold, serveOffer } from './test/offer-screen';

// The Taptic Engine is a native module's.
jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
}));

beforeEach(() => {
  serveOffer();
});

const fare = (name: RegExp) => screen.getByRole('radio', { name });

test('gives a light tap for another fare, none for the one already chosen', async () => {
  await open();

  await userEvent.press(fare(/^Standard/));
  expect(selectionAsync).not.toHaveBeenCalled();
  await userEvent.press(fare(/^Flex/));

  expect(selectionAsync).toHaveBeenCalledTimes(1);
});

test('gives a success tap once the hold is made', async () => {
  await open();
  makeHold();

  await pressHold();
  await screen.findByText('$455 held');

  expect(jest.mocked(notificationAsync).mock.calls).toEqual([[NotificationFeedbackType.Success]]);
});

test.each([
  [
    'the price moved',
    'The price changed before we could hold it',
    () =>
      HttpResponse.json(
        { error: 'price-changed', price: { amount: 46700, currency: 'CAD' } },
        { status: 409 },
      ),
  ],
  ['the request failed', "Couldn't hold the price", unavailable],
])('gives an error tap when %s', async (_why, notice, answer) => {
  await open();
  answerHolding(answer);

  await pressHold();
  await screen.findByText(notice);

  expect(jest.mocked(notificationAsync).mock.calls).toEqual([[NotificationFeedbackType.Error]]);
});

test('gives none with haptic feedback off', async () => {
  Settings.set({ haptics: false });
  await open();
  makeHold();

  await userEvent.press(fare(/^Flex/));
  await pressHold();
  await screen.findByText('$455 held');

  expect(selectionAsync).not.toHaveBeenCalled();
  expect(notificationAsync).not.toHaveBeenCalled();
});
