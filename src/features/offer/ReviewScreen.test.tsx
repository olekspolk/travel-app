// The review of a hold (docs/specs/offer.md, rules 19–22).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { Alert } from 'react-native';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115 } from '@/test/offers';
import { server, unavailable } from '@/test/server';

import { channelOf } from '@contrail/contract';

import {
  holdBar,
  holdOfAc115,
  linkTo,
  makeHold,
  passInBackground,
  serveHold,
  serveOffer,
} from './test-offer';

const linkToHold = '/search/holds/h1';
const press = (name: string) => userEvent.press(screen.getByRole('button', { name }));

/** Opens the review of a hold made at 2:12 p.m. on the device's clock, from its link. */
async function openReview() {
  jest.useFakeTimers({ now: new Date(2026, 11, 20, 14, 12) });
  serveOffer();
  serveHold(holdOfAc115());
  await renderRouter('./src/app', { initialUrl: linkToHold });
  await screen.findByText('Toronto → Vancouver');
}

/** Answers `DELETE /api/holds/h1`. Returns how many times it was asked. */
function answerRelease(answer: () => Response | Promise<Response>) {
  const asked: unknown[] = [];
  server.use(
    http.delete(`${config.apiUrl}/api/holds/:holdId`, ({ params }) => {
      asked.push(params.holdId);
      return answer();
    }),
  );
  return asked;
}

/** Answers the system's question with the button that has this text. */
async function answerAlert(text: string) {
  const [, , buttons = []] = jest.mocked(Alert.alert).mock.lastCall ?? [];
  await act(() => buttons.find((button) => button.text === text)?.onPress?.());
}

beforeEach(() => {
  // The system draws the question: it is outside what a test can render.
  jest.spyOn(Alert, 'alert').mockImplementation();
});

test('Continue opens the review of the hold just made', async () => {
  serveOffer();
  makeHold();
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
  await press('Hold for 20 min');

  await userEvent.press(await screen.findByRole('button', { name: 'Continue' }));

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
  expect(screen).toHavePathname(linkToHold);
});

test('sums up the trip, the held price and the time left', async () => {
  await openReview();
  await act(() => jest.advanceTimersByTimeAsync(12_000));

  for (const text of [
    'Fri, Jan 15 · 1 adult · Economy',
    '8:00 a.m. YYZ → 10:25 a.m. YVR',
    'Air Canada AC 115 · Standard',
    'Total (CAD)',
    '$455',
    '19:48',
    'Until 2:32 p.m.',
  ]) {
    expect(screen.getByText(text)).toBeOnTheScreen();
  }
});

test('doesn’t take payments', async () => {
  await openReview();

  expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeDisabled();
  expect(screen.getByText("Booking isn't part of this demo")).toBeOnTheScreen();
});

test('keeps the hold unless the traveller confirms its release', async () => {
  const asked = answerRelease(() => new HttpResponse(null, { status: 204 }));
  await openReview();

  await press('Release hold');
  await answerAlert('Keep hold');

  expect(Alert.alert).toHaveBeenCalledTimes(1);
  expect(asked).toEqual([]);
  expect(screen.getByRole('button', { name: 'Release hold' })).toBeEnabled();
});

test('releases the hold once and returns to the offer, which can be held again', async () => {
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const asked = answerRelease(async () => {
    await answered;
    serveOffer();
    return new HttpResponse(null, { status: 204 });
  });
  await openReview();

  await press('Release hold');
  await answerAlert('Release');
  expect(screen.getByRole('button', { name: 'Releasing…' })).toBeDisabled();
  answer();

  await waitFor(() => expect(screen).toHavePathname(linkTo(ac115)));
  expect(await screen.findByRole('button', { name: 'Hold for 20 min' })).toBeEnabled();
  expect(screen.queryByText('Your hold ended')).not.toBeOnTheScreen();
  expect(asked).toEqual(['h1']);
});

test('lets the offer it came from be held again after a release', async () => {
  serveOffer();
  makeHold();
  answerRelease(() => {
    serveHold();
    return new HttpResponse(null, { status: 204 });
  });
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
  await press('Hold for 20 min');
  await userEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await screen.findByText('Toronto → Vancouver');

  await press('Release hold');
  await answerAlert('Release');

  await waitFor(() => expect(screen).toHavePathname(linkTo(ac115)));
  expect(await holdBar().findByText('$455')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Hold for 20 min' })).toBeEnabled();
});

test('doesn’t say the hold ended while it is being released', async () => {
  const socketServer = fakeSocketServer();
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerRelease(async () => {
    await answered;
    return new HttpResponse(null, { status: 204 });
  });
  await openReview();
  const channel = channelOf.hold('h1');
  await waitFor(() => expect(socketServer.received).toContainEqual({ type: 'subscribe', channel }));
  await press('Release hold');
  await answerAlert('Release');

  // The API sends the end of the hold before it answers the request.
  await act(() => socketServer.send(channel, holdOfAc115({ status: 'released' })));
  await act(() => jest.advanceTimersByTimeAsync(100));

  expect(screen.queryByText('Your hold ended')).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Releasing…' })).toBeDisabled();
  answer();
  await waitFor(() => expect(screen).toHavePathname(linkTo(ac115)));
});

test('shows the offer’s other hold after the newest one is released', async () => {
  serveOffer();
  const older = holdOfAc115();
  serveHold(
    holdOfAc115({ id: 'h2', fareId: 'flex', price: { amount: 58900, currency: 'CAD' } }),
    older,
  );
  answerRelease(() => {
    serveHold(older);
    return new HttpResponse(null, { status: 204 });
  });
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('$589 held');
  await press('Continue');
  await screen.findByText('Toronto → Vancouver');

  await press('Release hold');
  await answerAlert('Release');

  await waitFor(() => expect(screen).toHavePathname(linkTo(ac115)));
  expect(await screen.findByText('$455 held')).toBeOnTheScreen();
});

test('stays where the traveller went while the hold was being released', async () => {
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const asked = answerRelease(async () => {
    await answered;
    return new HttpResponse(null, { status: 204 });
  });
  await openReview();
  await press('Release hold');
  await answerAlert('Release');
  await waitFor(() => expect(asked).toHaveLength(1));

  await act(() => router.back());
  answer();
  await act(() => jest.advanceTimersByTimeAsync(100));

  expect(screen).toHavePathname('/search');
});

test('can’t release the hold twice by leaving the review and coming back', async () => {
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  const asked = answerRelease(async () => {
    await answered;
    return new HttpResponse(null, { status: 204 });
  });
  await openReview();
  await press('Release hold');
  await answerAlert('Release');

  await act(() => router.back());
  await act(() => router.push(linkToHold));

  expect(await screen.findByRole('button', { name: 'Releasing…' })).toBeDisabled();
  expect(asked).toHaveLength(1);
  answer();
  expect(await screen.findByText('Your hold ended')).toBeOnTheScreen();
});

test('keeps the hold and says so when the release fails', async () => {
  answerRelease(unavailable);
  await openReview();

  await press('Release hold');
  await answerAlert('Release');

  expect(await screen.findByText("Couldn't release the hold")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Release hold' })).toBeEnabled();
  expect(screen).toHavePathname(linkToHold);
});

test('says when the hold ended, and opens the offer at its current price', async () => {
  await openReview();

  await passInBackground(20);

  expect(screen.getByText('Your hold ended at 2:32 p.m.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Release hold' })).not.toBeOnTheScreen();
  await press('See current price');
  expect(screen).toHavePathname(linkTo(ac115));
});

test('says a hold the API doesn’t know isn’t available', async () => {
  server.use(
    http.get(`${config.apiUrl}/api/holds/h1`, () =>
      HttpResponse.json({ error: 'not-found' }, { status: 404 }),
    ),
  );

  await renderRouter('./src/app', { initialUrl: linkToHold });

  expect(await screen.findByText("This hold isn't available")).toBeOnTheScreen();
});

test('says so when the hold can’t load, and loads it on Try again', async () => {
  server.use(http.get(`${config.apiUrl}/api/holds/h1`, unavailable));
  await renderRouter('./src/app', { initialUrl: linkToHold });
  expect(await screen.findByText("Couldn't load your hold")).toBeOnTheScreen();

  serveOffer();
  serveHold(holdOfAc115());
  await press('Try again');

  expect(await screen.findByText('Toronto → Vancouver')).toBeOnTheScreen();
});

test('opens and leaves the review in the Saved tab for an offer opened there', async () => {
  const offerInSaved = `/saved/offers/${ac115.id}`;
  serveOffer();
  serveHold(holdOfAc115());
  answerRelease(() => {
    serveHold();
    return new HttpResponse(null, { status: 204 });
  });
  await renderRouter('./src/app', { initialUrl: offerInSaved });

  await userEvent.press(await screen.findByRole('button', { name: 'Continue' }));
  await screen.findByText('Toronto → Vancouver');
  expect(screen).toHavePathname('/saved/holds/h1');
  await press('Release hold');
  await answerAlert('Release');

  await waitFor(() => expect(screen).toHavePathname(offerInSaved));
});

test('opens a hold from a link into Saved, and its offer there once the hold ended', async () => {
  serveOffer();
  serveHold(holdOfAc115({ status: 'expired' }));
  await renderRouter('./src/app', { initialUrl: '/saved/holds/h1' });

  await userEvent.press(await screen.findByRole('button', { name: 'See current price' }));

  expect(screen).toHavePathname(`/saved/offers/${ac115.id}`);
});
