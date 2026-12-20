// Holding a fare from the offer screen (docs/specs/offer.md, rules 10–15 and 17).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115, ac115At } from '@/test/offers';
import { server } from '@/test/server';

import { channelOf, type Offer } from '@contrail/contract';

import {
  holdBar,
  answerHolding,
  answerOffer,
  holdOfAc115,
  linkTo,
  makeHold,
  passInBackground,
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

/** Goes back to the search form, and lets the app drop what only the offer's screen used. */
async function leave() {
  await act(() => router.back());
  await act(() => jest.advanceTimersByTimeAsync(1_000));
}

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

  await leave();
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
  await leave();
  await act(() => router.push(linkTo(ac115)));
  await screen.findByRole('button', { name: 'Holding…' });

  answer();

  expect(await holdBar().findByText("Couldn't hold the price")).toBeOnTheScreen();
  const askedAgain = makeHold();
  await userEvent.press(button('Try again'));
  expect(await holdBar().findByText('$455 held')).toBeOnTheScreen();
  expect(askedAgain).toEqual(asked);
});

test('comes back to the fare that was being held', async () => {
  serveOffer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerHolding(async () => {
    await answered;
    return unavailable();
  });
  await open();
  await pickFare(/^Flex/);
  await pressHold();
  await leave();
  await act(() => router.push(linkTo(ac115)));
  await screen.findByRole('button', { name: 'Holding…' });

  answer();

  expect(await holdBar().findByText("Couldn't hold the price")).toBeOnTheScreen();
  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/^Flex/);
});

test('forgets a failure once the hold turns out to be made', async () => {
  serveOffer();
  answerHolding(() => HttpResponse.error());
  await open();
  await pressHold();
  await holdBar().findByText("Couldn't hold the price");
  await leave();
  serveHold(holdOfAc115());
  await act(() => router.push(linkTo(ac115)));
  await screen.findByText('$455 held');

  await passInBackground(20);

  expect(holdBar().getByText('Your hold ended')).toBeOnTheScreen();
  expect(button('Hold for 20 min')).toBeEnabled();
});

test('keeps showing a hold just made when an older answer says there is none', async () => {
  serveOffer();
  const { promise: held, resolve: answerHold } = Promise.withResolvers<void>();
  const { promise: listed, resolve: answerList } = Promise.withResolvers<void>();
  let lists = 0;
  answerHolding(async () => {
    await held;
    return HttpResponse.json(holdOfAc115(), { status: 201 });
  });
  await open();
  await pressHold();
  await leave();
  server.use(
    http.get(`${config.apiUrl}/api/holds`, async () => {
      lists += 1;
      await listed;
      return HttpResponse.json([]);
    }),
  );
  await act(() => router.push(linkTo(ac115)));
  await waitFor(() => expect(lists).toBe(1));

  answerHold();
  await screen.findByText('$455 held');
  answerList();
  await act(() => jest.advanceTimersByTimeAsync(100));

  expect(holdBar().getByText('$455 held')).toBeOnTheScreen();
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

test('shows the refusal’s price when the offer can’t load again', async () => {
  serveOffer();
  answerHolding(() => {
    answerOffer(unavailable);
    return HttpResponse.json(
      { error: 'price-changed', price: { amount: 46700, currency: 'CAD' } },
      { status: 409 },
    );
  });
  await open();
  await pressHold();

  expect(await holdBar().findByText('The price changed before we could hold it')).toBeOnTheScreen();
  expect(holdBar().getByText('$467')).toBeOnTheScreen();
});

test('still says the price changed when it has moved again since', async () => {
  serveOffer();
  answerHolding(() => {
    serveOffer(ac115At(41000, 2));
    return HttpResponse.json(
      { error: 'price-changed', price: { amount: 46700, currency: 'CAD' } },
      { status: 409 },
    );
  });
  await open();
  await pressHold();

  expect(await holdBar().findByText('$476')).toBeOnTheScreen();
  expect(holdBar().getByText('The price changed before we could hold it')).toBeOnTheScreen();
});

test('doesn’t bring up an old refusal on a later visit', async () => {
  serveOffer();
  answerHolding(() => {
    serveOffer(ac115At(40100, 1));
    return HttpResponse.json(
      { error: 'price-changed', price: { amount: 46700, currency: 'CAD' } },
      { status: 409 },
    );
  });
  await open();
  await pressHold();
  await holdBar().findByText('The price changed before we could hold it');

  await leave();
  await act(() => router.push(linkTo(ac115)));

  expect(await screen.findByRole('button', { name: 'Hold for 20 min' })).toBeEnabled();
  expect(holdBar().getByText('$467')).toBeOnTheScreen();
  expect(screen.queryByText('The price changed before we could hold it')).not.toBeOnTheScreen();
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

test('tries again with the same key after an answer it can’t read', async () => {
  serveOffer();
  const asked = answerHolding(() => HttpResponse.json({ id: 'h1' }, { status: 201 }));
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
