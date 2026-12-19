import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { selectConnectionStatus, useAppSelector } from '@/store';

/** "Live" while the market's changes arrive, "Reconnecting…" while the connection is down. */
export function LiveStatus() {
  const { t } = useTranslation('search');
  const status = useAppSelector(selectConnectionStatus);
  if (status === 'open') {
    return (
      <View style={styles.row}>
        <View style={styles.dot} />
        <Text style={styles.live}>{t('live')}</Text>
      </View>
    );
  }
  if (status === 'reconnecting')
    return <Text style={styles.reconnecting}>{t('reconnecting')}</Text>;
  return null;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: PlatformColor('systemGreen') },
  live: { fontSize: 13, fontWeight: '600', color: PlatformColor('systemGreen') },
  reconnecting: { fontSize: 13, color: PlatformColor('secondaryLabel') },
});
