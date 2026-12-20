import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

/** The Settings tab's first screen: only its large title until the feature lands. */
export function SettingsScreen() {
  const { t } = useTranslation('settings');
  return (
    <>
      <Stack.Title large>{t('title')}</Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" />
    </>
  );
}
