import { PlatformColor, Pressable, StyleSheet, Text, View } from 'react-native';

/** What a screen says in place of its content, with one way on if there is any. */
export function Message({
  text,
  action,
}: {
  text: string;
  action?: { label: string; onPress: () => unknown };
}) {
  return (
    <View style={styles.centered}>
      <Text style={styles.message}>{text}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.button}>
          <Text style={styles.buttonText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  message: { fontSize: 17, textAlign: 'center', color: PlatformColor('label') },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: PlatformColor('systemBlue'),
  },
  buttonText: { fontSize: 17, fontWeight: '600', color: 'white' },
});
