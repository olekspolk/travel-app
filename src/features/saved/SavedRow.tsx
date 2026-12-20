import type { SavedFlight } from '@contrail/contract';
import { Button, RNHostView, SwipeActions } from '@expo/ui/swift-ui';
import { listRowBackground, listRowInsets, listRowSeparator } from '@expo/ui/swift-ui/modifiers';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { cardStyles, endsOf, useFlightTexts } from '@/shared';

/** The card draws itself: the list adds only the space around it. */
const looksLikeCard = [
  listRowBackground('clear'),
  listRowSeparator('hidden'),
  listRowInsets({ top: 6, bottom: 6, leading: 16, trailing: 16 }),
];

/** One saved flight in the native list. Swiping it left removes it, unless a change is on its way. */
export function SavedRow({
  flight,
  pending,
  onRemove,
}: {
  flight: SavedFlight;
  pending: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation('saved');
  return (
    <SwipeActions modifiers={looksLikeCard}>
      <RNHostView matchContents={{ vertical: true }}>
        <SavedCard flight={flight} />
      </RNHostView>
      {pending ? null : (
        <SwipeActions.Actions>
          <Button
            testID={`remove ${flight.offer.id}`}
            role="destructive"
            label={t('swipeRemove')}
            systemImage="trash"
            onPress={onRemove}
          />
        </SwipeActions.Actions>
      )}
    </SwipeActions>
  );
}

/** The flight's trip, its price now and the change since it was saved. */
function SavedCard({ flight }: { flight: SavedFlight }) {
  const { t } = useTranslation('saved');
  const texts = useFlightTexts();
  const { offer } = flight;
  const { flightNumber, departure } = endsOf(offer).first;
  return (
    <View testID={`saved ${offer.id}`} style={[cardStyles.shape, styles.row]}>
      <View style={styles.trip}>
        <Text style={styles.route}>{texts.route(offer)}</Text>
        <Text style={styles.secondary}>{texts.tripOf(offer)}</Text>
        <Text style={styles.secondary}>
          {t('departure', { flight: flightNumber, time: texts.clockTime(departure.at) })}
        </Text>
      </View>
      <PriceNow flight={flight} />
    </View>
  );
}

function PriceNow({ flight: { offer, savedPrice } }: { flight: SavedFlight }) {
  const { t } = useTranslation('saved');
  const texts = useFlightTexts();
  if (offer.status === 'sold-out') return <Text style={styles.soldOut}>{t('soldOut')}</Text>;
  const change = texts.priceChange(offer, savedPrice);
  return (
    <View style={styles.price}>
      <Text style={styles.amount}>{texts.price(offer.price)}</Text>
      {change ? (
        <Text style={[styles.change, change.down ? styles.down : styles.up]}>
          {t(change.down ? 'wentDown' : 'wentUp', { amount: change.amount })}
        </Text>
      ) : (
        <Text style={styles.same}>{t('same')}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  trip: { flex: 1, gap: 4 },
  route: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  price: { alignItems: 'flex-end', gap: 4 },
  amount: {
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
  change: { fontSize: 12, fontWeight: '600' },
  down: { color: PlatformColor('systemGreen') },
  up: { color: PlatformColor('systemRed') },
  same: { fontSize: 12, color: PlatformColor('secondaryLabel') },
  soldOut: { fontSize: 15, fontWeight: '600', color: PlatformColor('secondaryLabel') },
});
