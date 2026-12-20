// The time a hold has left, and its end (docs/specs/offer.md, rules 12 and 16–18).

import { act, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115 } from '@/test/offers';
import { server } from '@/test/server';

import { channelOf, type Hold } from '@contrail/contract';

import { ac115At, holdOfAc115, linkTo, serveHold, serveOffer } from './test-offer';

const SECOND = 1_000;
const MINUTE = 60 * SECOND;

const bar = () => within(screen.getByTestId('hold-bar'));
const pass = (milliseconds: number) => act(() => jest.advanceTimersByTimeAsync(milliseconds));

/** Opens AC 115 with Standard held, at 2:12 p.m. on the device's clock. */
async function openHeld(changes: Partial<Hold> = {}) {
  jest.useFakeTimers({ now: new Date(2026, 11, 20, 14, 12) });
  const socketServer = fakeSocketServer();
  const hold = holdOfAc115(changes);
  serveOffer();
  serveHold(hold);
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await bar().findByText('$455 held');
  await waitFor(() =>
    expect(socketServer.received).toContainEqual({
      type: 'subscribe',
      channel: channelOf.hold(hold.id),
    }),
  );
  return { socketServer, hold };
}

const canHoldAgain = () => bar().getByRole('button', { name: 'Hold for 20 min' });

test('counts down each second to the time the hold ends', async () => {
  await openHeld();

  await pass(12 * SECOND);

  expect(bar().getByText('19:48')).toBeOnTheScreen();
  expect(bar().getByText('Until 2:32 p.m.')).toBeOnTheScreen();
  await pass(SECOND);
  expect(bar().getByText('19:47')).toBeOnTheScreen();
});

test('counts from the API’s clock when the device’s is wrong', async () => {
  await openHeld({ serverTime: '2026-12-20T14:12:00Z', expiresAt: '2026-12-20T14:32:00Z' });

  await pass(12 * SECOND);

  expect(bar().getByText('19:48')).toBeOnTheScreen();
});

test('shows the right time left after the app was in the background', async () => {
  await openHeld();

  // iOS stops the app's timers in the background, while its clock runs on.
  jest.setSystemTime(Date.now() + 5 * MINUTE);
  await pass(SECOND);

  expect(bar().getByText(/^14:5\d$/)).toBeOnTheScreen();
});

test('tells VoiceOver the time left in minutes', async () => {
  await openHeld();

  await pass(12 * SECOND);

  expect(screen.getByLabelText('$455 held, 19 minutes left')).toBeOnTheScreen();
});

test('ends the hold when its time runs out, before the API says so', async () => {
  await openHeld();

  await pass(20 * MINUTE);

  expect(bar().getByText('Your hold ended')).toBeOnTheScreen();
  expect(bar().getByText('$455')).toBeOnTheScreen();
  expect(canHoldAgain()).toBeEnabled();
  expect(screen.getByRole('radio', { name: /^Flex/ })).toBeEnabled();
});

test('ends the hold when the API says so', async () => {
  const { socketServer, hold } = await openHeld();

  await act(() => socketServer.send(channelOf.hold(hold.id), { ...hold, status: 'expired' }));

  expect(await bar().findByText('Your hold ended')).toBeOnTheScreen();
});

test('never brings back a hold that ended', async () => {
  const { socketServer, hold } = await openHeld();

  await act(() => socketServer.send(channelOf.hold(hold.id), { ...hold, status: 'expired' }));
  await act(() => socketServer.send(channelOf.hold(hold.id), hold));
  await act(() => socketServer.send(channelOf.offer(ac115.id, 'CAD'), ac115At(40100, 1)));

  expect(await bar().findByText('$467')).toBeOnTheScreen();
  expect(bar().getByText('Your hold ended')).toBeOnTheScreen();
});

test('keeps the held price while the market moves the offer', async () => {
  const { socketServer } = await openHeld();

  await act(() => socketServer.send(channelOf.offer(ac115.id, 'CAD'), ac115At(40100, 1)));

  expect(await screen.findByRole('radio', { name: /^Standard.*\$467$/ })).toBeOnTheScreen();
  expect(bar().getByText('$455 held')).toBeOnTheScreen();
  expect(screen.queryByText(/ went up /)).not.toBeOnTheScreen();
});

test('lets the fare be held again when a restarted API forgot the hold', async () => {
  const { socketServer, hold } = await openHeld();

  await act(() => socketServer.goDown());
  server.use(
    http.get(`${config.apiUrl}/api/holds/${hold.id}`, () =>
      HttpResponse.json({ error: 'not-found' }, { status: 404 }),
    ),
  );
  socketServer.restart();
  await pass(SECOND);

  await waitFor(() => expect(canHoldAgain()).toBeEnabled());
  expect(bar().queryByText('Your hold ended')).not.toBeOnTheScreen();
});
