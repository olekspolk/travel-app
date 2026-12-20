// The tap the phone gives when the airports are swapped (docs/specs/settings.md, rule 10).

import { userEvent } from '@testing-library/react-native';
import { selectionAsync } from 'expo-haptics';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Settings } from 'react-native';

// The Taptic Engine is a native module's.
jest.mock('expo-haptics');

const swapAirports = async () => {
  await renderRouter('./src/app', { initialUrl: '/search' });
  await userEvent.press(screen.getByRole('button', { name: 'Swap From and To' }));
};

test('gives a light tap', async () => {
  await swapAirports();

  expect(selectionAsync).toHaveBeenCalledTimes(1);
});

test('gives none with haptic feedback off', async () => {
  Settings.set({ haptics: false });

  await swapAirports();

  expect(selectionAsync).not.toHaveBeenCalled();
});
