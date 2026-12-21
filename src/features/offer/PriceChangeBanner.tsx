import type { FareId, Price } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text } from 'react-native';

import { cardStyles, useFlightTexts } from '@/shared';

/** How far a fare's price moved since the screen first loaded it; nothing while it hasn't. */
export function PriceChangeBanner({
  fareId,
  price,
  firstPrice,
}: {
  fareId: FareId;
  price: Price;
  firstPrice: Price;
}) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const change = texts.priceChange(price, firstPrice);
  if (!change) return null;
  return (
    <Text style={[cardStyles.shape, styles.banner]}>
      {t(change.down ? 'wentDown' : 'wentUp', { fare: t(fareId), amount: change.amount })}
    </Text>
  );
}

const styles = StyleSheet.create({
  banner: { fontSize: 15, fontWeight: '600', color: PlatformColor('systemOrange') },
});
