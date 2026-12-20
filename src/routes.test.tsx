// The app shell from docs/specs/app-shell.md: which tab a start or a link opens. The tab bar and
// the large titles are native views; the simulator shows how they look.

import { renderRouter, screen } from 'expo-router/testing-library';
import { http, HttpResponse } from 'msw';
import { useColorScheme } from 'react-native';

import { config } from '@/config';
import { server } from '@/test/server';

// The Saved tab asks for its flights as soon as it is shown.
beforeEach(() => {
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
