// Choosing the app's language (docs/specs/settings.md, rules 2–4 and 6).

import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';

import { chooseInNativePicker } from '@/test/native-controls';

const mockLanguages = jest.fn();
// The device's languages come from a native module.
jest.mock('expo-localization', () => ({ getLocales: () => mockLanguages() }));

const deviceSpeaks = (languageCode: string) => mockLanguages.mockReturnValue([{ languageCode }]);

const open = (initialUrl: string) => renderRouter('./src/app', { initialUrl });
const chosenLanguage = (): unknown => screen.getByTestId('language').props.selection;

/** The titles of the screens and the tabs, which the system draws from props of native views. */
const titlesShown = () =>
  new Set(JSON.stringify(screen.toJSON()).match(/(?<="title":")[^"]+/g) ?? []);

test.each([
  ['fr', 'fr'],
  ['en', 'en'],
  ['uk', 'en'],
])('a device that speaks %s starts the app in %s', async (device, app) => {
  deviceSpeaks(device);

  await open('/settings');

  expect(chosenLanguage()).toBe(app);
});

test('speaks the chosen language on every screen at once', async () => {
  deviceSpeaks('en');
  await open('/search');
  expect(screen.getByText('Search flights')).toBeOnTheScreen();
  await act(() => router.navigate('/settings'));

  await chooseInNativePicker('language', 'fr');

  for (const title of ['Recherche', 'Enregistrés', 'Réglages']) {
    expect(titlesShown()).toContain(title);
  }
  await act(() => router.navigate('/search'));
  expect(screen.getByText('Rechercher des vols')).toBeOnTheScreen();
  expect(screen.getByTestId('search-date')).toHaveProp('modifiers', [
    expect.objectContaining({ key: 'locale', value: 'fr_CA' }),
  ]);
});

test('starts in the chosen language, whatever the device speaks', async () => {
  deviceSpeaks('fr');
  const app = await open('/settings');
  await chooseInNativePicker('language', 'en');
  await app.unmount();

  await open('/search');

  expect(screen.getByText('Search flights')).toBeOnTheScreen();
});
