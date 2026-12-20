import { useTranslation } from 'react-i18next';
import { Alert, PlatformColor, Pressable, StyleSheet, Text } from 'react-native';

/** Ends a hold early, once the traveller has confirmed it. */
export function ReleaseButton({
  pending,
  onRelease,
}: {
  pending: boolean;
  onRelease: () => Promise<void>;
}) {
  const { t } = useTranslation('offer');
  const confirm = () => {
    Alert.alert(t('releaseQuestion'), t('releaseMeans'), [
      { text: t('keepHold'), style: 'cancel' },
      { text: t('release'), style: 'destructive', onPress: () => void onRelease() },
    ]);
  };
  return (
    <Pressable
      accessibilityRole="button"
      disabled={pending}
      onPress={confirm}
      style={[styles.button, pending && styles.pending]}
    >
      <Text style={styles.text}>{t(pending ? 'releasing' : 'releaseHold')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', padding: 12 },
  pending: { opacity: 0.4 },
  text: { fontSize: 17, fontWeight: '600', color: PlatformColor('systemRed') },
});
