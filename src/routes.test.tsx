// The app shell from docs/specs/app-shell.md: which tab a start or a link opens. The tab bar and
// the large titles are native views; the simulator shows how they look.

import { userEvent } from '@testing-library/react-native';
import type { Offer } from '@travel-app/contract';
import { renderRouter, screen } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { useColorScheme } from 'react-native';

import { config } from '@/config';
import { fakeSocketServer } from '@/test/fake-socket-server';
import { ac115 } from '@/test/offers';
import { server } from '@/test/server';

/** Answers the offer's screen, for an offer nobody holds. */
const serveOffer = (offer: Offer) => {
  server.use(
    http.get(`${config.apiUrl}/api/holds`, () => HttpResponse.json([])),
    http.get(`${config.apiUrl}/api/offers/:offerId`, () => HttpResponse.json(offer)),
  );
};

// The Saved tab asks for its flights, and follows them, as soon as it is shown.
beforeEach(() => {
  fakeSocketServer();
  server.use(http.get(`${config.apiUrl}/api/saved`, () => HttpResponse.json([])));
});

test('the app opens on Search', async () => {
  await renderRouter('./src/app');

  expect(screen).toHaveSegments(['search']);
});

test.each(['saved', 'settings'])('a link to /%s opens that tab', async (tab) => {
  await renderRouter('./src/app', { initialUrl: `/${tab}` });

  expect(screen).toHaveSegments([tab]);
});

test.each([
  ['search', 'Search'],
  ['saved', 'Saved'],
  ['settings', 'Settings'],
])('the first screen of /%s has the heading "%s"', async (tab, title) => {
  await renderRouter('./src/app', { initialUrl: `/${tab}` });

  expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
});

test('a link to a path the app does not have says so, and leads to Search', async () => {
  await renderRouter('./src/app', { initialUrl: '/nowhere' });

  expect(screen.getByText("This page doesn't exist")).toBeOnTheScreen();
  await userEvent.press(screen.getByRole('button', { name: 'Go to Search' }));

  expect(screen).toHavePathname('/search');
});

test('a screen that breaks says so, and opens afresh', async () => {
  // Three fares, as the contract asks, but none is the Standard one the screen starts from.
  serveOffer({ ...ac115, fares: ac115.fares.map((fare) => ({ ...fare, id: 'basic' })) });
  jest.spyOn(console, 'error').mockReturnValue();
  await renderRouter('./src/app', { initialUrl: `/search/offers/${ac115.id}` });

  expect(await screen.findByText('Something went wrong')).toBeOnTheScreen();
  serveOffer(ac115);
  await userEvent.press(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByRole('radio', { name: /^Standard/ })).toBeOnTheScreen();
});

// The background colours the host views get: the screens' own come from the navigation theme.
const backgroundsShown = () =>
  JSON.stringify(screen.toJSON()).match(/(?<="backgroundColor":")[^"]+/g) ?? [];

// A test that sets the appearance leaves it set: reset the hook to the setup's light default.
afterEach(() => {
  jest.mocked(useColorScheme).mockReset();
});

const lightBackground = 'rgb(242, 242, 242)';
const darkBackground = 'rgb(1, 1, 1)';

test('the screens follow a dark system appearance', async () => {
  // React Native's Jest setup mocks the hook: the system appearance, a native module, is the boundary.
  jest.mocked(useColorScheme).mockReturnValue('dark');

  await renderRouter('./src/app', { initialUrl: '/saved' });

  expect(backgroundsShown()).toContain(darkBackground);
  expect(backgroundsShown()).not.toContain(lightBackground);
});

test('the screens are light in the light system appearance the Jest setup reports', async () => {
  await renderRouter('./src/app', { initialUrl: '/saved' });

  expect(backgroundsShown()).toContain(lightBackground);
  expect(backgroundsShown()).not.toContain(darkBackground);
});
