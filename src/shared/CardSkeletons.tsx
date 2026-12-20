import { PlatformColor, ScrollView, StyleSheet, View } from 'react-native';

/** Placeholder cards shown while a screen loads; `label` says what is loading. */
export function CardSkeletons({ label, cards }: { label: string; cards: number }) {
  return (
    <ScrollView testID="card-skeletons" contentInsetAdjustmentBehavior="automatic">
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={label}
        style={styles.list}
      >
        {Array.from({ length: cards }, (_, card) => (
          <View key={card} style={[cardStyles.shape, styles.card]}>
            <View style={[styles.bar, styles.short]} />
            <View style={styles.bar} />
            <View style={[styles.bar, styles.short]} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** The shape every card has, loaded or not. */
export const cardStyles = StyleSheet.create({
  shape: {
    padding: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
});

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  card: { gap: 14 },
  bar: { height: 14, borderRadius: 7, backgroundColor: PlatformColor('systemFill') },
  short: { width: '45%' },
});
