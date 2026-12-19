// The app shell from docs/specs/app-shell.md: which tab a start or a link opens. The tab bar and
// the large titles are native views; the simulator shows how they look.

import { renderRouter, screen } from 'expo-router/testing-library';
import { useColorScheme } from 'react-native';

test('the app opens on Search', async () => {
  await renderRouter('./src/app');

  expect(screen).toHavePathname('/search');
  expect(screen).toHaveSegments(['search']);
});

test.each(['search', 'saved', 'settings'])('a link to /%s opens that tab', async (tab) => {
  await renderRouter('./src/app', { initialUrl: `/${tab}` });

  expect(screen).toHaveSegments([tab]);
});

// What the screens' background is made of, as the host views get it.
const backgroundsShown = () =>
  new Set(JSON.stringify(screen.toJSON()).match(/(?<="backgroundColor":")rgb[^"]+/g));

test.each([
  ['light', 'rgb(242, 242, 242)'],
  ['dark', 'rgb(1, 1, 1)'],
] as const)('the screens follow a %s system appearance', async (scheme, background) => {
  // React Native's Jest setup mocks the hook: the system appearance, a native module, is the boundary.
  jest.mocked(useColorScheme).mockReturnValue(scheme);

  await renderRouter('./src/app', { initialUrl: '/saved' });

  expect(backgroundsShown()).toEqual(new Set([background]));
});
