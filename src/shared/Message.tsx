import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { PillButton } from './PillButton';

/** What a screen says in place of its content: `detail` says more, `action` is a way on. */
export function Message({
  text,
  detail,
  action,
}: {
  text: string;
  detail?: string;
  action?: { label: string; onPress: () => unknown };
}) {
  return (
    <View style={styles.centered}>
      <Text style={styles.message}>{text}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {action ? <PillButton label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  message: { fontSize: 17, textAlign: 'center', color: PlatformColor('label') },
  detail: { fontSize: 15, textAlign: 'center', color: PlatformColor('secondaryLabel') },
});
