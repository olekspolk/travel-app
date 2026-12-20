// The offer screen kept live by the market (docs/specs/offer.md, rules 8 and 9).

import { userEvent } from '@testing-library/react-native';
import { act, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115 } from '@/test/offers';

import { channelOf, type Offer } from '@contrail/contract';

import { ac115At, linkTo, serveOffer } from './test-offer';

const channel = channelOf.offer(ac115.id, 'CAD');

async function openListening() {
  const socketServer = fakeSocketServer();
  serveOffer();
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
  await waitFor(() => expect(socketServer.received).toContainEqual({ type: 'subscribe', channel }));
  return {
    ...socketServer,
    sendOffer: (offer: Offer) => act(() => socketServer.send(channel, offer)),
  };
}

const bar = () => within(screen.getByTestId('hold-bar'));

test('shows no banner before the market moves', async () => {
  await openListening();

  expect(screen.queryByText(/ went /)).not.toBeOnTheScreen();
});

test('updates prices and seats, and says how far the chosen fare moved', async () => {
  const { sendOffer } = await openListening();

  await sendOffer({ ...ac115At(40200, 1), seatsLeft: 3 });

  expect(await bar().findByText('$468')).toBeOnTheScreen();
  expect(screen.getByText('3 seats left')).toBeOnTheScreen();
  expect(screen.getByText('Standard went up by $13')).toBeOnTheScreen();
});

test('says when the chosen fare went down', async () => {
  const { sendOffer } = await openListening();

  await sendOffer(ac115At(37700, 1));

  expect(await screen.findByText('Standard went down by $12')).toBeOnTheScreen();
});

test('names the fare the traveller picks', async () => {
  const { sendOffer } = await openListening();
  await sendOffer(ac115At(40200, 1));

  await userEvent.press(screen.getByRole('radio', { name: /^Flex/ }));

  expect(screen.getByText('Flex went up by $13')).toBeOnTheScreen();
});

test('takes the banner away once the price is back', async () => {
  const { sendOffer } = await openListening();
  await sendOffer(ac115At(40200, 1));
  await screen.findByText(/ went up /);

  await sendOffer(ac115At(38900, 2));

  await waitFor(() => expect(screen.queryByText(/ went /)).not.toBeOnTheScreen());
  expect(bar().getByText('$455')).toBeOnTheScreen();
});

test('ignores a change older than the offer shown', async () => {
  const { sendOffer } = await openListening();

  await sendOffer(ac115At(40200, 2));
  await sendOffer(ac115At(37700, 1));
  await sendOffer({ ...ac115At(40200, 3), seatsLeft: 2 });

  expect(await screen.findByText('2 seats left')).toBeOnTheScreen();
  expect(bar().getByText('$468')).toBeOnTheScreen();
});

test('loads the offer again after the connection comes back, keeping its first price', async () => {
  jest.useFakeTimers();
  const { goDown, restart } = await openListening();

  await act(() => goDown());
  const asked = serveOffer(ac115At(40200, 5));
  restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));

  expect(await screen.findByText('Standard went up by $13')).toBeOnTheScreen();
  expect(asked).toHaveLength(1);
});
