import { CurrencySchema } from '@contrail/contract';
import { Form, Host, Section, Text } from '@expo/ui/swift-ui';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { takeBackAllSet } from '@/notifications';
import { APPEARANCES, LANGUAGES } from '@/store';

import { ChoicePicker } from './ChoicePicker';
import { SettingSwitch } from './SettingSwitch';

/** What the traveller can choose, in the system's own form (docs/specs/settings.md). */
export function SettingsScreen() {
  const { t } = useTranslation('settings');
  return (
    <>
      <Stack.Title large>{t('title')}</Stack.Title>
      <Host style={styles.form}>
        <Form>
          <Section title={t('appearance')}>
            <ChoicePicker setting="appearance" values={APPEARANCES} look="segmented" />
          </Section>
          <Section title={t('region')} footer={<Text>{t('regionHint')}</Text>}>
            <ChoicePicker setting="language" values={LANGUAGES} look="menu" />
            <ChoicePicker setting="currency" values={CurrencySchema.options} look="menu" />
          </Section>
          <Section title={t('feedback')} footer={<Text>{t('hapticsHint')}</Text>}>
            <SettingSwitch setting="haptics" />
          </Section>
          <Section title={t('notifications')} footer={<Text>{t('notificationsHint')}</Text>}>
            <SettingSwitch setting="holdReminders" onSwitchedOff={takeBackAllSet} />
          </Section>
        </Form>
      </Host>
    </>
  );
}

const styles = StyleSheet.create({ form: { flex: 1 } });
