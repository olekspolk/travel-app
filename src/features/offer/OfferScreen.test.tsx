// The offer screen of docs/specs/offer.md (rules 1–7).

import { userEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import { act, renderRouter, screen, within } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { PlatformColor } from 'react-native';

import { config } from '@/config';
import { ac115, f8641 } from '@/test/offers';
import { server } from '@/test/server';

import { holdBar, answerOffer, linkTo, serveOffer } from './test-offer';

const open = (offer = ac115) => renderRouter('./src/app', { initialUrl: linkTo(offer) });

test('opens from a link, priced in CAD, titled with the flight and its airline', async () => {
  const asked = serveOffer();

  await open();

  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
  expect(screen.getByText('Air Canada')).toBeOnTheScreen();
  expect(asked).toEqual([{ offerId: ac115.id, currency: 'CAD' }]);
});

test.each([
  ['an offer', ac115],
  ['a sold-out offer', { ...ac115, seatsLeft: 0, status: 'sold-out' as const }],
])('opens %s from its card in a search', async (_what, tapped) => {
  const offers = [f8641, tapped];
  server.use(
    http.get(`${config.apiUrl}/api/offers`, () =>
      HttpResponse.json({ searchId: 'YYZ-YVR.2027-01-15.1.economy.CAD', offers }),
    ),
  );
  serveOffer(tapped);
  await renderRouter('./src/app', {
    initialUrl: '/search/offers?from=YYZ&to=YVR&date=2027-01-15&adults=1&cabin=economy',
  });

  await userEvent.press(await screen.findByLabelText(/^AC 115,/));

  expect(await screen.findByText('Fri, Jan 15 · 1 adult · Economy')).toBeOnTheScreen();
  expect(screen).toHavePathname(linkTo(ac115));
});

test('has the search form to go back to when it opened from a link', async () => {
  serveOffer();
  await open();
  await screen.findByText('AC 115');

  await act(() => router.back());

  expect(screen).toHavePathname('/search');
});

test('shows a segment with its airports, local times, duration and aircraft', async () => {
  serveOffer();

  await open();

  const segment = within(
    await screen.findByLabelText(
      'Toronto YYZ, 8:00 a.m., to Vancouver YVR, 10:25 a.m., 5h 25m, Boeing 737 MAX 8',
    ),
  );
  for (const text of ['Toronto YYZ', '8:00 a.m.', 'Vancouver YVR', '10:25 a.m.']) {
    expect(segment.getByText(text)).toBeOnTheScreen();
  }
  expect(segment.getByText('5h 25m · Boeing 737 MAX 8')).toBeOnTheScreen();
});

test('shows the time on the ground between two segments', async () => {
  serveOffer(f8641);

  await open(f8641);

  expect(
    await screen.findByLabelText(/^Toronto YYZ, 6:00 a\.m\., to Calgary YYC, 8:35 a\.m\., 4h 35m/),
  ).toBeOnTheScreen();
  expect(screen.getByText('1h 25m in Calgary')).toBeOnTheScreen();
  expect(
    screen.getByLabelText(/^Calgary YYC, 10:00 a\.m\., to Vancouver YVR, 11:10 a\.m\., 2h 10m/),
  ).toBeOnTheScreen();
});

test('highlights the seats left when they are few', async () => {
  serveOffer();

  await open();

  expect(await screen.findByText('4 seats left')).toHaveStyle({
    color: PlatformColor('systemRed'),
  });
});

test('lists the fares with their conditions, Standard chosen', async () => {
  serveOffer();

  await open();

  await screen.findByText('AC 115');
  const fares = screen.getAllByRole('radio');
  expect(fares.map((fare) => String(fare.props.accessibilityLabel))).toEqual([
    'Basic, Cabin bag, no changes, $389',
    'Standard, Cabin bag, 23 kg bag, seat choice, $455',
    'Flex, Standard with free changes, $589',
  ]);
  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/^Standard/);
  expect(holdBar().getByText('$455')).toBeOnTheScreen();
  expect(holdBar().getByText('CAD · 1 adult')).toBeOnTheScreen();
});

test('prices the bar for the fare the traveller picks', async () => {
  serveOffer();
  await open();

  await userEvent.press(await screen.findByRole('radio', { name: /^Flex/ }));

  expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(/^Flex/);
  expect(holdBar().getByText('$589')).toBeOnTheScreen();
});

test('shows skeletons while the offer loads', async () => {
  const { promise: answered, resolve: answer } = Promise.withResolvers<void>();
  answerOffer(async () => {
    await answered;
    return HttpResponse.json(ac115);
  });

  await open();

  expect(screen.getByLabelText('Loading flight')).toBeOnTheScreen();
  answer();
  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
  expect(screen.queryByLabelText('Loading flight')).not.toBeOnTheScreen();
});

test('says so when the offer can’t load, and loads it on Try again', async () => {
  answerOffer(() => HttpResponse.json({ error: 'unavailable' }, { status: 503 }));
  await open();
  expect(await screen.findByText("Couldn't load this flight")).toBeOnTheScreen();

  serveOffer();
  await userEvent.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
});

test('treats an answer that breaks the contract as one that failed', async () => {
  jest.spyOn(console, 'error').mockImplementation();
  answerOffer(() => HttpResponse.json({ ...ac115, fares: [] }));

  await open();

  expect(await screen.findByText("Couldn't load this flight")).toBeOnTheScreen();
});

test('says an offer the API doesn’t know isn’t available', async () => {
  answerOffer(() => HttpResponse.json({ error: 'not-found' }, { status: 404 }));

  await open();

  expect(await screen.findByText("This flight isn't available")).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeOnTheScreen();
});
