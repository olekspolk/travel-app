import type { FareId, Offer } from '@contrail/contract';
import { GlassView } from 'expo-glass-effect';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFlightTexts } from '@/shared';

import { fareOf } from './offer-fares';

/** The glass bar at the bottom: the chosen fare's price for all the adults. */
export function HoldBar({ offer, fareId }: { offer: Offer; fareId: FareId }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const { bottom } = useSafeAreaInsets();
  const { price } = fareOf(offer.fares, fareId);
  return (
    <GlassView testID="hold-bar" style={[styles.bar, { bottom: Math.max(bottom, 12) }]}>
      <View style={styles.texts}>
        <Text style={styles.price}>{texts.price(price)}</Text>
        <Text style={styles.secondary}>
          {t('pricedFor', { currency: price.currency, adults: texts.adults(offer.adults) })}
        </Text>
      </View>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingLeft: 20,
    paddingRight: 12,
    borderRadius: 32,
  },
  texts: { flex: 1 },
  price: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
});
