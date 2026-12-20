// What the settings say when iOS doesn't allow notifications (docs/specs/settings.md, rule 17).

import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Linking } from 'react-native';

import { bringAppToForeground } from '@/test/app-state';
import { phone } from '@/test/fake-notifications';
import { pressNativeButton } from '@/test/native-controls';

const openSettings = () => renderRouter('./src/app', { initialUrl: '/settings' });

test('leads to iOS Settings, and is gone once they are allowed there', async () => {
  const openIosSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  phone.setPermission('denied');
  await openSettings();
  await waitFor(() => expect(screen.getByTestId('allowNotifications')).toBeOnTheScreen());

  await pressNativeButton('allowNotifications');

  expect(openIosSettings).toHaveBeenCalledTimes(1);
  phone.setPermission('granted');
  await bringAppToForeground();
  await waitFor(() => expect(screen.queryByTestId('allowNotifications')).not.toBeOnTheScreen());
});

test('says nothing before iOS has asked', async () => {
  await openSettings();

  expect(screen.queryByTestId('allowNotifications')).not.toBeOnTheScreen();
});
