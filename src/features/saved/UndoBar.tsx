import { GlassView } from 'expo-glass-effect';
import { useTranslation } from 'react-i18next';
import { PlatformColor, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The glass bar over the list that names the flight just removed and puts it back. */
export function UndoBar({
  route,
  pending,
  onUndo,
}: {
  route: string;
  pending: boolean;
  onUndo: () => unknown;
}) {
  const { t } = useTranslation('saved');
  // The safe area ends above the tab bar.
  const { bottom } = useSafeAreaInsets();
  return (
    <GlassView style={[styles.bar, { bottom: bottom + 8 }]}>
      <Text style={styles.text}>{t('removed', { route })}</Text>
      <Pressable
        accessibilityRole="button"
        disabled={pending}
        onPress={onUndo}
        style={[styles.undo, pending && styles.pending]}
      >
        <Text style={styles.undoText}>{t('undo')}</Text>
      </Pressable>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 8,
    borderRadius: 26,
  },
  text: { flex: 1, paddingVertical: 14, fontSize: 15, color: PlatformColor('label') },
  undo: { height: 44, justifyContent: 'center', paddingHorizontal: 12 },
  pending: { opacity: 0.4 },
  undoText: { fontSize: 15, fontWeight: '600', color: PlatformColor('systemBlue') },
});
