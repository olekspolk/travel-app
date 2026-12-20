import { Button, Section, Text } from '@expo/ui/swift-ui';
import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { takeBackHoldReminders } from '@/features/offer';
import { useNotificationPermission } from '@/notifications';

import { SettingSwitch } from './SettingSwitch';

/** What the phone tells the traveller of, and the way to iOS Settings while it isn't allowed to. */
export function NotificationsSection() {
  const { t } = useTranslation('settings');
  const refused = useNotificationPermission() === 'denied';
  return (
    <Section title={t('notifications')} footer={<Text>{t('notificationsHint')}</Text>}>
      <SettingSwitch setting="priceDrops" />
      <SettingSwitch setting="holdReminders" onSwitchedOff={takeBackHoldReminders} />
      {refused ? (
        <>
          <Text>{t('notificationsOff')}</Text>
          <Button
            testID="allowNotifications"
            label={t('openIosSettings')}
            onPress={() => {
              void Linking.openSettings();
            }}
          />
        </>
      ) : null}
    </Section>
  );
}
