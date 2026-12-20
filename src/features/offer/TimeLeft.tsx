import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text } from 'react-native';

/** "19:48", counting down. VoiceOver reads the minutes, and only when asked. */
export function TimeLeft({ seconds }: { seconds: number }) {
  const { t } = useTranslation('offer');
  const minutes = Math.floor(seconds / 60);
  return (
    <Text accessibilityLabel={t('minutesLeft', { count: minutes })} style={styles.time}>
      {`${minutes}:${String(seconds % 60).padStart(2, '0')}`}
    </Text>
  );
}

const styles = StyleSheet.create({
  time: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('systemGreen'),
  },
});
