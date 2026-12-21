import type { Fare, FareId } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';
import { PlatformColor, Pressable, StyleSheet, Text, View } from 'react-native';

import { cardStyles, useFlightTexts } from '@/shared';

/** The three fares of an offer, one of them chosen; `locked` while a hold is on one. */
export function FareList({
  fares,
  chosen,
  locked,
  onChoose,
}: {
  fares: Fare[];
  chosen: FareId;
  locked: boolean;
  onChoose: (fareId: FareId) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {fares.map((fare) => (
        <FareRow
          key={fare.id}
          fare={fare}
          chosen={fare.id === chosen}
          locked={locked}
          onPress={() => {
            onChoose(fare.id);
          }}
        />
      ))}
    </View>
  );
}

function FareRow({
  fare,
  chosen,
  locked,
  onPress,
}: {
  fare: Fare;
  chosen: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation('offer');
  const { price } = useFlightTexts();
  const texts = {
    name: t(fare.id),
    conditions: t(`${fare.id}Conditions`),
    price: price(fare.price),
  };
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: chosen, disabled: locked }}
      disabled={locked}
      accessibilityLabel={t('fareLabel', texts)}
      onPress={onPress}
      style={[
        cardStyles.shape,
        styles.fare,
        chosen && styles.chosen,
        locked && !chosen && styles.locked,
      ]}
    >
      <View style={[styles.mark, chosen && styles.markChosen]}>
        <View style={styles.markInside} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name}>{texts.name}</Text>
        <Text style={styles.conditions}>{texts.conditions}</Text>
      </View>
      <Text style={styles.price}>{texts.price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  fare: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  locked: { opacity: 0.5 },
  chosen: { borderColor: PlatformColor('systemBlue') },
  // Its ring isn't a border: React Native draws those in the system's appearance, whichever the app has.
  mark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    padding: 2,
    backgroundColor: PlatformColor('systemGray3'),
  },
  markChosen: { padding: 7, backgroundColor: PlatformColor('systemBlue') },
  markInside: {
    flex: 1,
    borderRadius: 9,
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
  },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: PlatformColor('label') },
  conditions: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  price: {
    fontSize: 17,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
});
