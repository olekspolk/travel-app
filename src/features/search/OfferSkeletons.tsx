import { useTranslation } from 'react-i18next';
import { PlatformColor, ScrollView, StyleSheet, View } from 'react-native';

import { cardStyles } from './OfferCard';

const CARDS = [1, 2, 3, 4];

/** Four placeholder cards shown while a search loads. */
export function OfferSkeletons() {
  const { t } = useTranslation('search');
  return (
    <ScrollView testID="offer-skeletons" contentInsetAdjustmentBehavior="automatic">
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={t('loadingFlights')}
        style={styles.list}
      >
        {CARDS.map((card) => (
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

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  card: { gap: 14 },
  bar: { height: 14, borderRadius: 7, backgroundColor: PlatformColor('systemFill') },
  short: { width: '45%' },
});
