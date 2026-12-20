import { PlatformColor, Pressable, StyleSheet, Text } from 'react-native';

/** The app's main button. */
export function PillButton({
  label,
  disabled = false,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress?: () => unknown;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && styles.disabled]}
    >
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: PlatformColor('systemBlue'),
  },
  disabled: { opacity: 0.4 },
  text: { fontSize: 17, fontWeight: '600', color: 'white' },
});
