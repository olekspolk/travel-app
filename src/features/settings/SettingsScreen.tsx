import { Form, Host, Picker, Section, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import {
  APPEARANCES,
  choose,
  LANGUAGES,
  selectPreferences,
  useAppDispatch,
  useAppSelector,
} from '@/store';

/** What the traveller can choose, in the system's own form (docs/specs/settings.md). */
export function SettingsScreen() {
  const { t } = useTranslation('settings');
  const { appearance, language } = useAppSelector(selectPreferences);
  const dispatch = useAppDispatch();
  return (
    <>
      <Stack.Title large>{t('title')}</Stack.Title>
      <Host style={styles.form}>
        <Form>
          <Section title={t('appearance')}>
            <Picker
              testID="appearance"
              label={t('appearance')}
              selection={appearance}
              onSelectionChange={(chosen) => {
                dispatch(choose({ appearance: chosen }));
              }}
              modifiers={[pickerStyle('segmented')]}
            >
              {APPEARANCES.map((each) => (
                <Text key={each} modifiers={[tag(each)]}>
                  {t(each)}
                </Text>
              ))}
            </Picker>
          </Section>
          <Section>
            <Picker
              testID="language"
              label={t('language')}
              selection={language}
              onSelectionChange={(chosen) => {
                dispatch(choose({ language: chosen }));
              }}
              modifiers={[pickerStyle('menu')]}
            >
              {LANGUAGES.map((each) => (
                <Text key={each} modifiers={[tag(each)]}>
                  {t(each)}
                </Text>
              ))}
            </Picker>
          </Section>
        </Form>
      </Host>
    </>
  );
}

const styles = StyleSheet.create({ form: { flex: 1 } });
