import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { PillButton } from './PillButton';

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
      {action ? <PillButton label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  message: { fontSize: 17, textAlign: 'center', color: PlatformColor('label') },
});
