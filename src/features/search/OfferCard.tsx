import type { Offer, Price } from '@contrail/contract';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { useLocale } from '@/i18n';

import { daysLater, formatClockTime, formatPrice } from './format';

/** Seats left at or below this many are highlighted. */
const FEW_SEATS = 5;
/** Above this many, the card shows "9+ seats". */
const MANY_SEATS = 9;

/** The texts an offer's card shows, in the traveller's language. */
function useOfferTexts(offer: Offer) {
  const { t } = useTranslation('search');
  const locale = useLocale();
  const first = offer.segments[0];
  const last = offer.segments.at(-1);
  if (!first || !last) throw new Error('An offer has at least one segment.');
  const days = daysLater(first.departure.at, last.arrival.at);
  const arrival = formatClockTime(last.arrival.at, locale);
  const hours = Math.floor(offer.durationMinutes / 60);
  const minutes = offer.durationMinutes % 60;
  return {
    flight: first.flightNumber,
    airline: offer.airline.name,
    departure: formatClockTime(first.departure.at, locale),
    arrival: days > 0 ? t('laterDay', { time: arrival, days }) : arrival,
    duration: t('duration', { hours, minutes, paddedMinutes: String(minutes).padStart(2, '0') }),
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
    seats:
      offer.seatsLeft > MANY_SEATS ? t('manySeats') : t('seatsLeft', { count: offer.seatsLeft }),
    price: offer.status === 'sold-out' ? t('soldOut') : formatPrice(offer.price, locale),
  };
}

/** One offer of a search: its flight, times, stops, seats left and price. */
export function OfferCard({ offer, firstPrice }: { offer: Offer; firstPrice: Price | undefined }) {
  const { t } = useTranslation('search');
  const texts = useOfferTexts(offer);
  const fewSeats = offer.status === 'available' && offer.seatsLeft <= FEW_SEATS;
  return (
    <View accessible accessibilityLabel={t('offerLabel', texts)} style={styles.card}>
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
        <Text style={[styles.secondary, fewSeats && styles.fewSeats]}>{texts.seats}</Text>
        <View style={styles.priceRow}>
          {offer.status === 'available' && firstPrice ? (
            <PriceChange from={firstPrice} to={offer.price} />
          ) : null}
          <Text style={styles.price}>{texts.price}</Text>
        </View>
      </View>
    </View>
  );
}

/** "↓ $12" in green or "↑ $12" in red; nothing while the price hasn't moved. */
function PriceChange({ from, to }: { from: Price; to: Price }) {
  const { t } = useTranslation('search');
  const locale = useLocale();
  const moved = to.amount - from.amount;
  if (moved === 0) return null;
  const amount = formatPrice({ amount: Math.abs(moved), currency: to.currency }, locale);
  return moved < 0 ? (
    <Text style={[styles.change, styles.down]}>{t('priceDown', { amount })}</Text>
  ) : (
    <Text style={[styles.change, styles.up]}>{t('priceUp', { amount })}</Text>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 22,
    borderCurve: 'continuous',
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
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
