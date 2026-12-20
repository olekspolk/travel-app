// An offer and its hold in the currency the traveller picks (docs/specs/settings.md, rules 7–9).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';

import { ac115, ac115InUsd } from '@/test/offers';
import { pickUsDollars } from '@/test/settings';
import { unavailable } from '@/test/server';

import { answerHolding, answerOffer, holdBar, linkTo, makeHold, serveOffer } from './test-offer';

/** AC 115 as it is in the currency each request asks for. */
const serveInBoth = () => {
  const asked = answerOffer(() =>
    HttpResponse.json(asked.at(-1)?.currency === 'USD' ? ac115InUsd : ac115),
  );
  return asked;
};

async function open() {
  await renderRouter('./src/app', { initialUrl: linkTo(ac115) });
  await screen.findByText('AC 115');
}

const pressHold = () => userEvent.press(holdBar().getByRole('button', { name: 'Hold for 20 min' }));

/** Picks US dollars in the Settings tab, and comes back to the offer. */
async function changeToUsd() {
  await pickUsDollars();
  await act(() => router.back());
}

test('shows the offer in the new currency, without a price change', async () => {
  serveInBoth();
  await open();

  await changeToUsd();

  await screen.findByTestId('hold-bar');
  expect(holdBar().getByText('US$332.15')).toBeOnTheScreen();
  expect(screen.queryByText(/went (up|down)/)).not.toBeOnTheScreen();
});

test('holds the fare at the price shown, in its currency', async () => {
  serveInBoth();
  await open();
  await changeToUsd();
  await screen.findByTestId('hold-bar');
  const asked = answerHolding(unavailable);

  await pressHold();

  await waitFor(() =>
    expect(asked).toMatchObject([
      { body: { fareId: 'standard', expectedPrice: { amount: 33215, currency: 'USD' } } },
    ]),
  );
});

test('keeps a hold in the currency it was made with', async () => {
  serveOffer();
  makeHold();
  await open();
  await pressHold();
  await holdBar().findByText('$455 held');

  await changeToUsd();

  expect(await screen.findByText('$455 held')).toBeOnTheScreen();
});

test('asks anew, with a new key, when the currency changed after a failure', async () => {
  serveInBoth();
  const asked = answerHolding(unavailable);
  await open();
  await pressHold();
  await holdBar().findByText("Couldn't hold the price");

  await changeToUsd();
  await screen.findByTestId('hold-bar');
  await pressHold();

  await waitFor(() => expect(asked).toHaveLength(2));
  expect(asked[1]?.key).not.toBe(asked[0]?.key);
});
