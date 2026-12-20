// The Settings tab: what it shows and keeps (docs/specs/settings.md, rules 1–5).

import { renderRouter, screen } from 'expo-router/testing-library';
import { Appearance, Settings } from 'react-native';

import { chooseInNativePicker, switchNativeToggle } from '@/test/native-controls';

const openSettings = () => renderRouter('./src/app', { initialUrl: '/settings' });

const chosenIn = (testID: string): unknown => screen.getByTestId(testID).props.selection;

/** The appearance iOS was last told to give the app. */
const appearanceAsked = () => jest.mocked(Appearance.setColorScheme).mock.lastCall?.[0];

beforeEach(() => {
  // The app's own appearance is a native module's.
  jest.spyOn(Appearance, 'setColorScheme').mockReturnValue(undefined);
});

test('follows the system’s appearance until the traveller picks one', async () => {
  await openSettings();

  expect(chosenIn('appearance')).toBe('system');
  expect(appearanceAsked()).toBe('auto');
});

test('makes the whole app dark, and lets it follow the system again', async () => {
  await openSettings();

  await chooseInNativePicker('appearance', 'dark');

  expect(chosenIn('appearance')).toBe('dark');
  expect(appearanceAsked()).toBe('dark');

  await chooseInNativePicker('appearance', 'system');

  expect(appearanceAsked()).toBe('auto');
});

test('keeps the choice when the app starts again', async () => {
  const app = await openSettings();
  await chooseInNativePicker('appearance', 'light');
  await app.unmount();

  await openSettings();

  expect(chosenIn('appearance')).toBe('light');
  expect(appearanceAsked()).toBe('light');
});

test('takes a stored value it doesn’t know as not chosen', async () => {
  Settings.set({ appearance: 'sepia' });

  await openSettings();

  expect(chosenIn('appearance')).toBe('system');
});

test('keeps a switch off when the app is shown anew, as after an error', async () => {
  const app = await openSettings();
  expect(screen.getByTestId('haptics')).toHaveProp('isOn', true);

  await switchNativeToggle('haptics', false);
  expect(screen.getByTestId('haptics')).toHaveProp('isOn', false);
  await app.unmount();
  await openSettings();

  expect(screen.getByTestId('haptics')).toHaveProp('isOn', false);
});

test('keeps a switch off when the app starts again', async () => {
  // iOS gives a stored switch back as a number.
  Settings.set({ haptics: 0, priceDrops: 1 });

  await openSettings();

  expect(screen.getByTestId('haptics')).toHaveProp('isOn', false);
  expect(screen.getByTestId('priceDrops')).toHaveProp('isOn', true);
});

test('takes an unknown stored currency as not chosen, that one alone', async () => {
  Settings.set({ currency: 'EUR', appearance: 'dark' });

  await openSettings();

  expect(chosenIn('currency')).toBe('CAD');
  expect(chosenIn('appearance')).toBe('dark');
});
