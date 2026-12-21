// The search form and its airport picker (docs/specs/search.md, rules 1–10).

import { userEvent } from '@testing-library/react-native';
import type { Airport } from '@travel-app/contract';
import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';

import { config } from '@/config';
import { chooseInNativePicker, chooseNativeDate, stepNativeStepper } from '@/test/native-controls';
import { bringAppToForeground } from '@/test/app-state';
import { server, unavailable } from '@/test/server';
import { answerSearches } from '@/test/searches';

const zone = { timeZone: 'America/Toronto' };
const billyBishop: Airport = {
  code: 'YTZ',
  name: 'Billy Bishop Toronto City',
  city: 'Toronto',
  ...zone,
};
const pearson: Airport = { code: 'YYZ', name: 'Toronto Pearson', city: 'Toronto', ...zone };
const vancouver: Airport = {
  code: 'YVR',
  name: 'Vancouver International',
  city: 'Vancouver',
  timeZone: 'America/Vancouver',
};

const airportsAsked: string[] = [];
let searchesSent: Record<string, string>[];

function answerAirports(answers: Record<string, Airport[] | Promise<Airport[]>>) {
  server.use(
    http.get(`${config.apiUrl}/api/airports`, async ({ request }) => {
      const q = new URL(request.url).searchParams.get('q') ?? '';
      airportsAsked.push(q);
      return HttpResponse.json(await (answers[q] ?? []));
    }),
  );
}

let user: ReturnType<typeof userEvent.setup>;

beforeEach(() => {
  airportsAsked.length = 0;
  jest.useFakeTimers({ now: new Date(2027, 0, 14, 9, 30) });
  user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
  answerAirports({ '': [pearson, vancouver], tor: [billyBishop, pearson], van: [vancouver] });
  searchesSent = answerSearches();
});

const field = (name: 'From' | 'To') => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const searchButton = () => screen.getByRole('button', { name: 'Search flights' });

async function typeInPicker(text: string) {
  await user.type(screen.getByLabelText('Search airports'), text);
  await act(() => jest.advanceTimersByTimeAsync(300));
}

async function choose(name: 'From' | 'To', text: string, airport: Airport) {
  await user.press(field(name));
  await typeInPicker(text);
  await user.press(await screen.findByRole('button', { name: new RegExp(`^${airport.code},`) }));
}

test('starts with no airports and Search flights disabled', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  expect(field('From')).toHaveAccessibleName('From, Choose an airport');
  expect(field('To')).toHaveAccessibleName('To, Choose an airport');
  expect(searchButton()).toBeDisabled();
});

test('offers the popular airports before the traveller types', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  await user.press(field('From'));

  expect(await screen.findByText('Popular airports')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^YYZ,/ })).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: /^YVR,/ }));
  expect(field('From')).toHaveAccessibleName('From, Vancouver, YVR · Vancouver International');
});

test('looks up airports by one letter, and offers the popular ones again without it', async () => {
  answerAirports({ '': [pearson, vancouver], b: [billyBishop] });
  await renderRouter('./src/app', { initialUrl: '/search' });
  await user.press(field('From'));

  await typeInPicker('b');

  expect(await screen.findByRole('button', { name: /^YTZ,/ })).toBeOnTheScreen();
  expect(screen.queryByText('Popular airports')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^YVR,/ })).not.toBeOnTheScreen();

  await user.clear(screen.getByLabelText('Search airports'));
  await act(() => jest.advanceTimersByTimeAsync(300));

  expect(screen.getByText('Popular airports')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^YVR,/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^YTZ,/ })).not.toBeOnTheScreen();
});

test('says when no airport matches', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await user.press(field('From'));

  await typeInPicker('zzz');

  expect(await screen.findByText('No airports found')).toBeOnTheScreen();
});

test('says that airports are loading', async () => {
  const { promise: popularLate, resolve: answerPopular } = Promise.withResolvers<Airport[]>();
  answerAirports({ '': popularLate });
  await renderRouter('./src/app', { initialUrl: '/search' });

  await user.press(field('From'));

  expect(screen.getByLabelText('Loading airports')).toBeOnTheScreen();
  answerPopular([pearson]);
  expect(await screen.findByRole('button', { name: /^YYZ,/ })).toBeOnTheScreen();
  expect(screen.queryByLabelText('Loading airports')).not.toBeOnTheScreen();
});

test('looks up airports once the traveller stops typing', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  await user.press(field('From'));
  await typeInPicker('tor');

  expect(await screen.findByRole('button', { name: /^YTZ,/ })).toHaveAccessibleName(
    'YTZ, Billy Bishop Toronto City, Toronto',
  );
  expect(screen.getByRole('button', { name: /^YYZ,/ })).toBeOnTheScreen();
  expect(airportsAsked).toEqual(['', 'tor']);
});

test('sets the field the picker was opened for and closes it', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  await choose('From', 'tor', pearson);

  expect(field('From')).toHaveAccessibleName('From, Toronto, YYZ · Toronto Pearson');
  expect(screen.queryByLabelText('Search airports')).not.toBeOnTheScreen();
});

test('does not offer the airport already chosen for the other field', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);

  await user.press(field('To'));
  await typeInPicker('tor');

  expect(await screen.findByRole('button', { name: /^YTZ,/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^YYZ,/ })).not.toBeOnTheScreen();
});

test('never shows the airports of older text in place of newer', async () => {
  const { promise: torontoLate, resolve: answerToronto } = Promise.withResolvers<Airport[]>();
  answerAirports({ tor: torontoLate, van: [vancouver] });
  await renderRouter('./src/app', { initialUrl: '/search' });

  await user.press(field('To'));
  await typeInPicker('tor');
  await user.clear(screen.getByLabelText('Search airports'));
  await typeInPicker('van');
  expect(await screen.findByRole('button', { name: /^YVR,/ })).toBeOnTheScreen();
  answerToronto([billyBishop, pearson]);
  await act(() => jest.advanceTimersByTimeAsync(0));

  expect(screen.queryByRole('button', { name: /^YTZ,/ })).not.toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^YVR,/ })).toBeOnTheScreen();
});

test('swaps From and To', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);

  await user.press(screen.getByRole('button', { name: 'Swap From and To' }));

  expect(field('From')).toHaveAccessibleName('From, Vancouver, YVR · Vancouver International');
  expect(field('To')).toHaveAccessibleName('To, Toronto, YYZ · Toronto Pearson');
});

test('keeps Search flights disabled until both airports are chosen', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });

  await choose('From', 'tor', pearson);
  expect(searchButton()).toBeDisabled();
  await choose('To', 'van', vancouver);

  expect(searchButton()).toBeEnabled();
});

test('searches tomorrow for 1 adult in Economy unless the traveller changes them', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);

  await user.press(searchButton());

  expect(await screen.findByText('AC 115')).toBeOnTheScreen();
  expect(screen).toHavePathname('/search/offers');
  expect(searchesSent).toEqual([
    { from: 'YYZ', to: 'YVR', date: '2027-01-15', adults: '1', cabin: 'economy', currency: 'CAD' },
  ]);
});

test('searches the date, adults and cabin the traveller picks', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);

  await chooseNativeDate('search-date', new Date(2027, 1, 6, 12));
  await stepNativeStepper('search-adults', 2);
  await chooseInNativePicker('search-cabin', 'business');
  await user.press(searchButton());

  await screen.findByText('AC 115');
  expect(searchesSent).toEqual([
    { from: 'YYZ', to: 'YVR', date: '2027-02-06', adults: '2', cabin: 'business', currency: 'CAD' },
  ]);
});

test('keeps its values after the traveller visits another tab', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);

  await act(() => router.navigate('/saved'));
  await act(() => router.navigate('/search'));

  expect(field('From')).toHaveAccessibleName('From, Toronto, YYZ · Toronto Pearson');
});

test('says when the airports cannot be looked up, and tries again', async () => {
  let failing = true;
  server.use(
    http.get(`${config.apiUrl}/api/airports`, () =>
      failing ? unavailable() : HttpResponse.json([billyBishop, pearson]),
    ),
  );
  await renderRouter('./src/app', { initialUrl: '/search' });
  await user.press(field('From'));
  await typeInPicker('tor');

  expect(await screen.findByText("Couldn't look up airports")).toBeOnTheScreen();
  failing = false;
  await user.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByRole('button', { name: /^YYZ,/ })).toBeOnTheScreen();
  expect(screen.queryByText("Couldn't look up airports")).not.toBeOnTheScreen();
});

test('searches the day after today when the traveller comes back on a later day', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);

  jest.setSystemTime(new Date(2027, 0, 16, 8, 0));
  await bringAppToForeground();
  await user.press(searchButton());

  await screen.findByText('AC 115');
  expect(searchesSent.map((search) => search.date)).toEqual(['2027-01-17']);
});

test('goes back to tomorrow once the date the traveller picked has passed', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);
  await chooseNativeDate('search-date', new Date(2027, 0, 15, 12));

  jest.setSystemTime(new Date(2027, 0, 16, 8, 0));
  await bringAppToForeground();
  await user.press(searchButton());

  await screen.findByText('AC 115');
  expect(searchesSent.map((search) => search.date)).toEqual(['2027-01-17']);
});

test('keeps the date the traveller picked while it is today', async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await choose('From', 'tor', pearson);
  await choose('To', 'van', vancouver);
  await chooseNativeDate('search-date', new Date(2027, 0, 16, 12));

  jest.setSystemTime(new Date(2027, 0, 16, 8, 0));
  await bringAppToForeground();
  await user.press(searchButton());

  await screen.findByText('AC 115');
  expect(searchesSent.map((search) => search.date)).toEqual(['2027-01-16']);
});
