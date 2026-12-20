import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, View } from 'react-native';

import { Message } from './Message';

/** What a link to a path the app doesn't have opens (docs/specs/app-shell.md). */
export function NoSuchPage() {
  const { t } = useTranslation('shared');
  const toSearch = () => {
    router.replace('/search');
  };
  return (
    // It is in no tab's stack, which would give it a background.
    <View style={styles.page}>
      <Message text={t('noSuchPage')} action={{ label: t('goToSearch'), onPress: toSearch }} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: PlatformColor('systemGroupedBackground') },
});
