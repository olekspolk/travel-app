import type { SavedFlight } from '@contrail/contract';
import { Button, RNHostView, SwipeActions } from '@expo/ui/swift-ui';
import {
  accessibilityAddTraits,
  accessibilityLabel,
  buttonStyle,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
} from '@expo/ui/swift-ui/modifiers';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';

import { cardStyles } from '@/shared';

import { useSavedTexts } from './saved-texts';

/** The card draws itself: the list adds only the space around it. */
const looksLikeCard = [
  listRowBackground('clear'),
  listRowSeparator('hidden'),
  listRowInsets({ top: 6, bottom: 6, leading: 16, trailing: 16 }),
];

/**
 * One saved flight in the native list: a tap opens it, swiping it left removes it, unless a change is
 * on its way. The tap is SwiftUI's too, since a React Native one would also fire while swiping.
 */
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
  const texts = useSavedTexts(flight);
  const offerId = flight.offer.id;
  return (
    <SwipeActions modifiers={looksLikeCard}>
      <Button
        testID={`open ${offerId}`}
        modifiers={[
          buttonStyle('plain'),
          accessibilityLabel(texts.label),
          accessibilityAddTraits(['isButton']),
        ]}
        onPress={() => {
          router.push({ pathname: '/saved/offers/[offerId]', params: { offerId } });
        }}
      >
        <RNHostView matchContents={{ vertical: true }}>
          <View
            testID={`saved ${offerId}`}
            pointerEvents="none"
            style={[cardStyles.shape, styles.row]}
          >
            <View style={styles.trip}>
              <Text style={styles.route}>{texts.route}</Text>
              <Text style={styles.secondary}>{texts.trip}</Text>
              <Text style={styles.secondary}>{texts.departure}</Text>
            </View>
            <View style={styles.price}>
              {texts.price ? <Text style={styles.amount}>{texts.price}</Text> : null}
              <Text style={toneStyles[texts.standing.tone]}>{texts.standing.text}</Text>
            </View>
          </View>
        </RNHostView>
      </Button>
      {pending ? null : (
        <SwipeActions.Actions>
          <Button
            testID={`remove ${offerId}`}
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  trip: { flex: 1, gap: 4 },
  route: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  // A long change, as in French, wraps rather than pushing the price off the card.
  price: { flexShrink: 1, alignItems: 'flex-end', gap: 4 },
  amount: {
    fontSize: 19,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
});

const toneStyles = StyleSheet.create({
  down: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'right',
    color: PlatformColor('systemGreen'),
  },
  up: { fontSize: 12, fontWeight: '600', textAlign: 'right', color: PlatformColor('systemRed') },
  same: { fontSize: 12, color: PlatformColor('secondaryLabel') },
  soldOut: { fontSize: 15, fontWeight: '600', color: PlatformColor('secondaryLabel') },
});
