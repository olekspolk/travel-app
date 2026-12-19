import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, View } from 'react-native';

const CARDS = [1, 2, 3, 4];

/** Four placeholder cards shown while a search loads. */
export function OfferSkeletons() {
  const { t } = useTranslation('search');
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('loadingFlights')}
      style={styles.list}
    >
      {CARDS.map((card) => (
        <View key={card} style={styles.card}>
          <View style={[styles.bar, styles.short]} />
          <View style={styles.bar} />
          <View style={[styles.bar, styles.short]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  card: {
    gap: 14,
    padding: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
  bar: { height: 14, borderRadius: 7, backgroundColor: PlatformColor('systemFill') },
  short: { width: '45%' },
});
