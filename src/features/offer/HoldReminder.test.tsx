// The reminder before a hold ends (docs/specs/settings.md, rules 11, 12, 15 and 16).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Alert, Settings } from 'react-native';

import { config } from '@/config';
import { phone } from '@/test/fake-notifications';
import { switchNativeToggle } from '@/test/native-controls';
import { ac115 } from '@/test/offers';
import { server, unavailable } from '@/test/server';

import { answerHolding, holdOfAc115, linkTo, makeHold, serveHold, serveOffer } from './test-offer';

const reminder = {
  title: 'Hold ends in 5 min',
  body: '$455 for AC 115 Toronto → Vancouver is held until 2:32 p.m.',
  // The clock runs a little while the hold is made.
  at: expect.closeTo(new Date(2026, 11, 20, 14, 27).getTime(), -3),
};

const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));

/** Holds AC 115 Standard at 2:12 p.m., until 2:32. */
async function hold() {
  serveOffer();
  makeHold();
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
  await press('Hold for 20 min');
  await screen.findByText('$455 held');
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 20, 14, 12) });
});

test('is set for 5 minutes before the end, once iOS has asked for permission', async () => {
  await hold();

  await waitFor(() => expect(phone.scheduled()).toEqual([reminder]));
  expect(phone.timesAsked()).toBe(1);
});

test('is set even when the traveller left before the hold was made', async () => {
  serveOffer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerHolding(async () => {
    await answered;
    return HttpResponse.json(holdOfAc115(), { status: 201 });
  });
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
  await press('Hold for 20 min');

  await act(() => router.back());
  answer();

  await waitFor(() => expect(phone.scheduled()).toEqual([reminder]));
});

test('isn’t set, nor asked about, when no hold is made', async () => {
  serveOffer();
  answerHolding(unavailable);
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');

  await press('Hold for 20 min');
  await screen.findByText("Couldn't hold the price");

  expect(phone.timesAsked()).toBe(0);
  expect(phone.scheduled()).toEqual([]);
});

test('isn’t set, nor asked about, with its switch off', async () => {
  Settings.set({ holdReminders: false });

  await hold();

  expect(phone.timesAsked()).toBe(0);
  expect(phone.scheduled()).toEqual([]);
});

test('is left out when the traveller refuses notifications; the hold stays', async () => {
  phone.willAnswer('denied');

  await hold();

  await waitFor(() => expect(phone.timesAsked()).toBe(1));
  expect(phone.scheduled()).toEqual([]);
  expect(screen.getByText('$455 held')).toBeOnTheScreen();
});

test('is taken back when the hold is released', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockReturnValue(undefined);
  await hold();
  await waitFor(() => expect(phone.scheduled()).toHaveLength(1));
  await press('Continue');
  await screen.findByText('Release hold');
  server.use(
    http.delete(`${config.apiUrl}/api/holds/h1`, () => new HttpResponse(null, { status: 204 })),
  );

  await press('Release hold');
  await act(() => alert.mock.lastCall?.[2]?.[1]?.onPress?.());

  await waitFor(() => expect(phone.scheduled()).toEqual([]));
});

test('is taken back when its switch goes off', async () => {
  await hold();
  await waitFor(() => expect(phone.scheduled()).toHaveLength(1));
  await act(() => router.navigate('/settings'));

  await switchNativeToggle('holdReminders', false);

  await waitFor(() => expect(phone.scheduled()).toEqual([]));
});

test('opens the review of the hold when tapped', async () => {
  await hold();
  await waitFor(() => expect(phone.scheduled()).toHaveLength(1));
  await act(() => router.navigate('/saved'));

  await phone.tap();

  expect(screen).toHavePathname('/search/holds/h1');
  expect(await screen.findByText('Release hold')).toBeOnTheScreen();
});

test('opens the review when the tap starts the app', async () => {
  await hold();
  await waitFor(() => expect(phone.scheduled()).toHaveLength(1));
  await screen.unmount();
  await phone.tap();
  serveHold(holdOfAc115());

  await renderRouter('./src/app');

  await waitFor(() => expect(screen).toHavePathname('/search/holds/h1'));
  await act(() => router.back());
  expect(screen).toHavePathname('/search');
});
