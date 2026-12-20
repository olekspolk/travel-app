import type { Offer, Price } from '@contrail/contract';
import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlatformColor, Pressable, StyleSheet, Text, View } from 'react-native';

import { cardStyles, endsOf, useFlightTexts } from '@/shared';

import { priceChangeOf } from './offer';

/** The texts an offer's card shows, in the traveller's language. */
function useOfferTexts(offer: Offer, firstPrice: Price | undefined) {
  const { t } = useTranslation('search');
  const flightTexts = useFlightTexts();
  const { first, last } = endsOf(offer);
  const seats = flightTexts.seats(offer);
  const priceChange = priceChangeOf(offer, firstPrice);
  const changedBy = flightTexts.price({
    amount: Math.abs(priceChange),
    currency: offer.price.currency,
  });
  const texts = {
    flight: first.flightNumber,
    airline: offer.airline.name,
    departure: flightTexts.clockTime(first.departure.at),
    arrival: flightTexts.arrivalTime(first.departure.at, last.arrival.at),
    duration: flightTexts.duration(offer.durationMinutes),
    stops:
      offer.stops === 0
        ? t('nonstop')
        : t('stops', {
            count: offer.stops,
            airports: offer.segments
              .slice(1)
              .map((each) => each.from)
              .join(', '),
          }),
    seats: seats.text,
    fewSeats: seats.few,
    price: offer.status === 'sold-out' ? t('soldOut') : flightTexts.price(offer.price),
  };
  if (priceChange === 0) return { ...texts, label: t('offerLabel', texts), priceChange: undefined };
  const down = priceChange < 0;
  const spoken = t(down ? 'priceFell' : 'priceRose', { amount: changedBy });
  return {
    ...texts,
    label: t('offerLabelWithChange', { ...texts, change: spoken }),
    /** "↓ $12" or "↑ $12" since the first load. */
    priceChange: { down, text: t(down ? 'priceDown' : 'priceUp', { amount: changedBy }) },
  };
}

/** One offer of a search: its flight, times, stops, seats left and price. Opens the offer. */
export function OfferCard({ offer, firstPrice }: { offer: Offer; firstPrice: Price | undefined }) {
  const texts = useOfferTexts(offer, firstPrice);
  const { priceChange } = texts;
  return (
    <Link href={{ pathname: '/search/offers/[offerId]', params: { offerId: offer.id } }} asChild>
      <Pressable
        accessibilityLabel={texts.label}
        style={StyleSheet.flatten([cardStyles.shape, styles.card])}
      >
        <View style={styles.row}>
          <Text style={styles.flight}>{texts.flight}</Text>
          <Text style={styles.secondary}>{texts.airline}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.time}>{texts.departure}</Text>
          <View style={styles.middle}>
            <Text style={styles.secondary}>{texts.duration}</Text>
            <Text style={styles.secondary}>{texts.stops}</Text>
          </View>
          <Text style={styles.time}>{texts.arrival}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.secondary, texts.fewSeats && styles.fewSeats]}>{texts.seats}</Text>
          <View style={styles.priceRow}>
            {priceChange ? (
              <Text style={[styles.change, priceChange.down ? styles.down : styles.up]}>
                {priceChange.text}
              </Text>
            ) : null}
            <Text style={styles.price}>{texts.price}</Text>
          </View>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  middle: { flex: 1, alignItems: 'center' },
  flight: { fontSize: 15, fontWeight: '600', color: PlatformColor('label') },
  time: {
    fontSize: 21,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  fewSeats: { color: PlatformColor('systemRed') },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  change: { fontSize: 12, fontWeight: '600' },
  down: { color: PlatformColor('systemGreen') },
  up: { color: PlatformColor('systemRed') },
  price: {
    fontSize: 21,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
});
