import { Form, Host, Section, Text } from '@expo/ui/swift-ui';
import { scrollContentBackground } from '@expo/ui/swift-ui/modifiers';
import { CurrencySchema } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { TabTitle } from '@/shared';
import { APPEARANCES, LANGUAGES } from '@/store';

import { ChoicePicker } from './ChoicePicker';
import { NotificationsSection } from './NotificationsSection';
import { SettingSwitch } from './SettingSwitch';

/** What the traveller can choose, in the system's own form (docs/specs/settings.md). */
export function SettingsScreen() {
  const { t } = useTranslation('settings');
  return (
    <>
      <TabTitle>{t('title')}</TabTitle>
      <Host style={styles.form}>
        <Form modifiers={[scrollContentBackground('hidden')]}>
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
          <NotificationsSection />
        </Form>
      </Host>
    </>
  );
}

const styles = StyleSheet.create({ form: { flex: 1 } });
