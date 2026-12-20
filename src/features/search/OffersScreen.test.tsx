// The offers screen of docs/specs/search.md, opened from a link (rules 11–15, 19, 20).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { HttpResponse } from 'msw';
import { PlatformColor } from 'react-native';

import { chooseInNativePicker } from '@/test/native-controls';
import { ac115, f8641, pd2391 } from '@/test/offers';

import {
  answerSearches,
  card,
  flightNumbersShown,
  torontoToVancouver,
  torontoToVancouverLink,
} from './test-offers';

test('searches what the link asks for, in CAD', async () => {
  const searchesSent = answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
  expect(searchesSent).toEqual([
    {
      from: 'YYZ',
      to: 'YVR',
      date: '2027-01-15',
      adults: '1',
      cabin: 'economy',
      currency: 'CAD',
    },
  ]);
});

test('shows skeleton cards while the search loads', async () => {
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerSearches(async () => {
    await answered;
    return HttpResponse.json(torontoToVancouver);
  });

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(screen.getByLabelText('Loading flights')).toBeOnTheScreen();
  // iOS then starts them below the header, as it does the offers.
  expect(screen.getByTestId('card-skeletons')).toHaveProp(
    'contentInsetAdjustmentBehavior',
    'automatic',
  );
  answer();
  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Loading flights')).not.toBeOnTheScreen();
});

test('shows the search under the title', async () => {
  answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(await screen.findByText('Fri, Jan 15 · 1 adult · Economy')).toBeOnTheScreen();
});

test('lists the offers in the Best order', async () => {
  answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('AC 115');
  expect(flightNumbersShown()).toEqual(['WS 701', 'AC 115', 'PD 2391', 'F8 641']);
});

test.each([
  ['cheapest', ['F8 641', 'WS 701', 'AC 115', 'PD 2391']],
  ['fastest', ['PD 2391', 'AC 115', 'WS 701', 'F8 641']],
])('lists the offers in the %s order the traveller picks', async (order, flights) => {
  answerSearches();
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  await screen.findByText('AC 115');

  await chooseInNativePicker('offer-order', order);

  expect(flightNumbersShown()).toEqual(flights);
});

test('shows a nonstop offer with its times, duration, seats and price', async () => {
  answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('AC 115');
  const ac = card('AC 115');
  for (const text of ['Air Canada', '8:00 a.m.', '10:25 a.m.', '5h 25m', 'Nonstop', '$389']) {
    expect(ac.getByText(text)).toBeOnTheScreen();
  }
  expect(ac.getByText('4 seats left')).toHaveStyle({ color: PlatformColor('systemRed') });
});

test('shows the stops of an offer with a connection', async () => {
  answerSearches();

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('F8 641');
  const f8 = card('F8 641');
  for (const text of ['6:00 a.m.', '11:10 a.m.', '8h 10m', '1 stop · YYC']) {
    expect(f8.getByText(text)).toBeOnTheScreen();
  }
  expect(f8.getByText('6 seats left')).not.toHaveStyle({ color: PlatformColor('systemRed') });
  expect(card('PD 2391').getByText('9+ seats')).toBeOnTheScreen();
});

test('marks a flight that lands the next day', async () => {
  const lateArrival = {
    ...pd2391,
    segments: pd2391.segments.map((each) => ({
      ...each,
      arrival: { ...each.arrival, at: '2027-01-16T00:20:00-08:00' },
    })),
  };
  answerSearches(() => HttpResponse.json({ ...torontoToVancouver, offers: [lateArrival] }));

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(await screen.findByText('12:20 a.m. +1')).toBeOnTheScreen();
});

test('shows a sold-out offer without its price', async () => {
  const soldOut = { ...ac115, seatsLeft: 0, status: 'sold-out' };
  answerSearches(() => HttpResponse.json({ ...torontoToVancouver, offers: [soldOut, f8641] }));

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  await screen.findByText('AC 115');
  expect(card('AC 115').getByText('Sold out')).toBeOnTheScreen();
  expect(card('AC 115').queryByText('$389')).not.toBeOnTheScreen();
});

test('says so when the date has no flights', async () => {
  answerSearches(() => HttpResponse.json({ ...torontoToVancouver, offers: [] }));

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(await screen.findByText('No flights on this date')).toBeOnTheScreen();
});

test('offers to try again when the search fails', async () => {
  answerSearches(() => HttpResponse.json({ error: 'unavailable' }, { status: 503 }));
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  expect(await screen.findByText("Couldn't load flights")).toBeOnTheScreen();

  answerSearches();
  await userEvent.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
});

test('never shows the offers of the search before under a new one', async () => {
  answerSearches();
  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });
  await screen.findByText('AC 115');
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerSearches(async () => {
    await answered;
    return HttpResponse.json({ error: 'unavailable' }, { status: 503 });
  });

  await act(() => router.setParams({ to: 'YUL' }));

  expect(screen.getByLabelText('Loading flights')).toBeOnTheScreen();
  expect(screen.queryByText('AC 115')).not.toBeOnTheScreen();
  answer();
  expect(await screen.findByText("Couldn't load flights")).toBeOnTheScreen();
});

test('treats a response that breaks the contract as a failure', async () => {
  answerSearches(() => HttpResponse.json({ searchId: 'x', offers: [{ id: 'AC 115' }] }));

  await renderRouter('./src/app', { initialUrl: torontoToVancouverLink });

  expect(await screen.findByText("Couldn't load flights")).toBeOnTheScreen();
});

test.each([
  ['without a date', '/search/offers?from=YYZ&to=YVR&adults=1&cabin=economy'],
  ['with 0 adults', '/search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=0&cabin=economy'],
  ['with an unknown cabin', '/search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=first'],
  [
    'to the airport it leaves from',
    '/search/offers?from=YYZ&to=YYZ&date=2027-01-15&adults=1&cabin=economy',
  ],
])('says a link %s is not complete and sends no search', async (_case, link) => {
  const searchesSent = answerSearches();

  await renderRouter('./src/app', { initialUrl: link });

  expect(await screen.findByText("This search link isn't complete")).toBeOnTheScreen();
  expect(searchesSent).toEqual([]);
});
