// "Price dropped" notifications (docs/specs/settings.md, rules 11 and 13–16).

import { channelOf } from '@contrail/contract';
import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Settings } from 'react-native';

import { bringAppToForeground } from '@/test/app-state';
import { phone } from '@/test/fake-notifications';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { switchNativeToggle } from '@/test/native-controls';
import { ac115, ac115At, ws701 } from '@/test/offers';
import { torontoToVancouverLink } from '@/test/searches';

import { fakeSavedApi } from './fake-saved-api';
import { savedAt, serveSaved } from './test-saved';

const channel = channelOf.saved('CAD');

const dropped = (price: string, less: string) => ({
  title: 'Price dropped',
  body: `Toronto → Vancouver on Fri, Jan 15 is now ${price}, ${less} less than when you saved it.`,
});

/** Lets iOS answer what the app asked of it, so a notice that comes is there. */
const settle = () => act(() => jest.advanceTimersByTimeAsync(10));

/** The app on `tab`, following AC 115: saved at $401, at `amount` when the list loads. */
async function follow({ amount = 41200, tab = '/search' } = {}) {
  const socketServer = fakeSocketServer();
  serveSaved(savedAt(ac115At(amount, 1), 40100), savedAt(ws701, 34200));
  await renderRouter('./src/app', { initialUrl: tab });
  await waitFor(() => expect(socketServer.received).toEqual([{ type: 'subscribe', channel }]));
  let version = 1;
  return {
    socketServer,
    /** The market moves AC 115's price to each amount in turn. */
    async move(...amounts: number[]) {
      for (const each of amounts) {
        version += 1;
        const offer = ac115At(each, version);
        await act(() => socketServer.send(channel, offer));
        await settle();
      }
    },
  };
}

beforeEach(() => {
  phone.setPermission('granted');
});

test('tells once that a price fell below the saved one', async () => {
  const { move } = await follow();

  await move(38900, 38500);

  expect(phone.shown()).toEqual([dropped('$389', '$12')]);
});

test('tells again, in place of the first, once the price was back', async () => {
  const { move } = await follow();

  await move(38900, 38500, 40100, 39000);

  expect(phone.shown()).toEqual([dropped('$390', '$11')]);
});

test('keeps quiet about a flight that was cheaper already', async () => {
  const { move } = await follow({ amount: 38900 });

  await move(38500);

  expect(phone.shown()).toEqual([]);
});

test('keeps quiet while the Saved tab shows the price, and after it', async () => {
  const { move } = await follow({ tab: '/saved' });
  await screen.findByText(/^AC 115/);

  await move(38900);
  await screen.findByText('$389');
  await act(() => router.navigate('/search'));
  await move(38500);

  expect(phone.shown()).toEqual([]);
});

test('keeps quiet about a sold-out flight', async () => {
  const { socketServer } = await follow();

  await act(() =>
    socketServer.send(channel, { ...ac115At(38900, 2), seatsLeft: 0, status: 'sold-out' }),
  );
  await settle();

  expect(phone.shown()).toEqual([]);
});

test('tells of a price that fell while the connection was down', async () => {
  jest.useFakeTimers();
  const { socketServer } = await follow();
  await act(() => socketServer.goDown());
  serveSaved(savedAt(ac115At(38900, 2), 40100));

  socketServer.restart();
  await act(() => jest.advanceTimersByTimeAsync(1_000));

  await waitFor(() => expect(phone.shown()).toEqual([dropped('$389', '$12')]));
});

test('opens the flight in the Saved tab when tapped', async () => {
  const { move } = await follow();
  await move(38900);

  await phone.tap();

  expect(screen).toHavePathname(`/saved/offers/${ac115.id}`);
  await act(() => router.back());
  expect(screen).toHavePathname('/saved');
});

test('follows no prices with its switch off', async () => {
  const { socketServer } = await follow();
  await act(() => router.navigate('/settings'));

  await switchNativeToggle('priceDrops', false);

  await waitFor(() => expect(socketServer.openConnections()).toBe(0));
});

describe('permission', () => {
  const saveAc115 = async () => {
    await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
    await screen.findByText('AC 115');
    const heart = screen.getByRole('button', { name: 'Save AC 115' });
    await waitFor(() => expect(heart).toBeEnabled());
    await userEvent.press(heart);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Remove AC 115 from saved' })).toBeEnabled(),
    );
  };

  beforeEach(() => {
    phone.setPermission('undetermined');
    fakeSavedApi({ offers: [ac115] });
  });

  test('is asked for after the first flight is saved, and prices are followed from then on', async () => {
    const socketServer = fakeSocketServer();

    await saveAc115();
    await waitFor(() => expect(phone.timesAsked()).toBe(1));
    // iOS's question takes the app out of the foreground, and the answer brings it back.
    await bringAppToForeground();
    await act(() => router.navigate('/settings'));

    await act(() => socketServer.send(channel, ac115At(37700, 1)));
    await waitFor(() => expect(phone.shown()).toEqual([dropped('$377', '$12')]));
  });

  test('isn’t asked for with the switch off', async () => {
    Settings.set({ priceDrops: false });

    await saveAc115();

    expect(phone.timesAsked()).toBe(0);
  });
});
