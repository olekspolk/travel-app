// Holding a fare from the offer screen (docs/specs/offer.md, rules 10–15 and 17).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';

import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115, ac115At } from '@/test/offers';

import { channelOf, type Offer } from '@contrail/contract';

import {
  holdBar,
  answerHolding,
  holdOfAc115,
  linkTo,
  makeHold,
  serveHold,
  serveOffer,
} from './test-offer';

async function open(offer: Offer = ac115) {
  await renderRouter('./src/app', { initialUrl: linkTo(offer) });
  await screen.findByText('AC 115');
}

const button = (name: string) => holdBar().getByRole('button', { name });
const pressHold = () => userEvent.press(button('Hold for 20 min'));
const pickFare = (name: RegExp) => userEvent.press(screen.getByRole('radio', { name }));

const unavailable = () => HttpResponse.json({ error: 'unavailable' }, { status: 503 });

test('holds the chosen fare at the price shown', async () => {
  serveOffer();
  const asked = makeHold();
  await open();

  await pressHold();

  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
  expect(asked).toEqual([
    {
      key: expect.stringMatching(/.{16,}/),
      body: {
        offerId: ac115.id,
        fareId: 'standard',
        expectedPrice: { amount: 45500, currency: 'CAD' },
      },
    },
  ]);
  expect(holdBar().queryByRole('button', { name: 'Hold for 20 min' })).not.toBeOnTheScreen();
});

test('locks the button and the fares until the answer comes, without showing a hold', async () => {
  serveOffer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const asked = answerHolding(async () => {
    await answered;
    serveHold(holdOfAc115());
    return HttpResponse.json(holdOfAc115(), { status: 201 });
  });
  await open();

  await pressHold();

  expect(button('Holding…')).toBeDisabled();
  expect(screen.getByRole('radio', { name: /^Flex/ })).toBeDisabled();
  expect(holdBar().queryByText(/held/)).not.toBeOnTheScreen();
  await userEvent.press(button('Holding…'));
  answer();
  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
  expect(asked).toHaveLength(1);
});

test('still shows the hold as being made after leaving the offer and coming back', async () => {
  serveOffer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerHolding(async () => {
    await answered;
    serveHold(holdOfAc115());
    return HttpResponse.json(holdOfAc115(), { status: 201 });
  });
  await open();
  await pressHold();

  await act(() => router.back());
  await act(() => router.push(linkTo(ac115)));

  expect(await screen.findByRole('button', { name: 'Holding…' })).toBeDisabled();
  answer();
  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
});

test('still tells of a failure, and tries it again, after leaving while it was pending', async () => {
  serveOffer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const asked = answerHolding(async () => {
    await answered;
    return unavailable();
  });
  await open();
  await pressHold();
  await act(() => router.back());
  await act(() => router.push(linkTo(ac115)));
  await screen.findByRole('button', { name: 'Holding…' });

  answer();

  expect(await holdBar().findByText("Couldn't hold the price")).toBeOnTheScreen();
  const askedAgain = makeHold();
  await userEvent.press(button('Try again'));
  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
  expect(askedAgain).toEqual(asked);
});

test('keeps the fares visible but locked while one is held', async () => {
  serveOffer();
  makeHold();
  await open();
  await pressHold();
  await holdBar().findByText('$455 held');

  expect(screen.getByRole('radio', { name: /^Flex/ })).toBeDisabled();
  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/^Standard/);
});

test('shows the new price and holds nothing when the price moved first', async () => {
  serveOffer();
  const newPrice = { amount: 46700, currency: 'CAD' };
  answerHolding(() => {
    serveOffer(ac115At(40100, 1));
    return HttpResponse.json({ error: 'price-changed', price: newPrice }, { status: 409 });
  });
  await open();
  await pressHold();

  expect(await holdBar().findByText('The price changed before we could hold it')).toBeOnTheScreen();
  expect(holdBar().getByText('$467')).toBeOnTheScreen();

  const askedAgain = makeHold(holdOfAc115({ price: { amount: 46700, currency: 'CAD' } }));
  await pressHold();

  expect(await holdBar().findByText('$467 held')).toBeOnTheScreen();
  expect(askedAgain).toMatchObject([{ body: { expectedPrice: newPrice } }]);
});

test('shows the seats left when they ran out first', async () => {
  serveOffer();
  answerHolding(() => {
    serveOffer({ ...ac115, seatsLeft: 0, status: 'sold-out', version: 1 });
    return HttpResponse.json({ error: 'sold-out' }, { status: 409 });
  });
  await open();
  await pressHold();

  expect(await holdBar().findByRole('button', { name: 'Sold out' })).toBeDisabled();
});

test('can’t hold when fewer seats are left than adults', async () => {
  const forTwo = { ...ac115, adults: 2, seatsLeft: 1 };
  serveOffer(forTwo);
  await open(forTwo);

  expect(button('Not enough seats')).toBeDisabled();
});

test('tries again with the same key after a failure, so no second hold is made', async () => {
  serveOffer();
  const asked = answerHolding(() => HttpResponse.error());
  await open();
  await pressHold();
  expect(await holdBar().findByText("Couldn't hold the price")).toBeOnTheScreen();

  const askedAgain = makeHold();
  await userEvent.press(button('Try again'));

  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
  expect(askedAgain).toEqual(asked);
});

test('starts a new request with a new key for another fare', async () => {
  serveOffer();
  const asked = answerHolding(unavailable);
  await open();
  await pressHold();
  await holdBar().findByText("Couldn't hold the price");

  await pickFare(/^Flex/);
  expect(holdBar().queryByText("Couldn't hold the price")).not.toBeOnTheScreen();
  await pressHold();

  await waitFor(() => expect(asked).toHaveLength(2));
  expect(asked[1]).toMatchObject({ body: { fareId: 'flex' } });
  expect(asked[1]?.key).not.toBe(asked[0]?.key);
});

test('starts a new request with a new key once the price moved', async () => {
  const socketServer = fakeSocketServer();
  serveOffer();
  const asked = answerHolding(unavailable);
  await open();
  await waitFor(() => expect(socketServer.openConnections()).toBe(1));
  await pressHold();
  await holdBar().findByText("Couldn't hold the price");

  await act(() => socketServer.send(channelOf.offer(ac115.id, 'CAD'), ac115At(40100, 1)));
  await holdBar().findByText('$467');
  await pressHold();

  await waitFor(() => expect(asked).toHaveLength(2));
  expect(asked[1]).toMatchObject({ body: { expectedPrice: { amount: 46700 } } });
  expect(asked[1]?.key).not.toBe(asked[0]?.key);
});

test('shows a fare held earlier as held, the newest of several', async () => {
  serveOffer();
  serveHold(
    holdOfAc115({ id: 'h2', fareId: 'flex', price: { amount: 58900, currency: 'CAD' } }),
    holdOfAc115(),
  );

  await open();

  expect(await holdBar().findByText('$589 held')).toBeOnTheScreen();
  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/^Flex/);
});
