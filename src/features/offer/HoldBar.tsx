import type { FareId, Offer } from '@contrail/contract';
import { GlassView } from 'expo-glass-effect';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton, useFlightTexts } from '@/shared';

import type { TimedHold } from './hold-api';
import { fareOf } from './offer-fares';
import { TimeLeft } from './TimeLeft';
import type { HoldState } from './use-hold';

/** The glass bar at the bottom: the chosen fare's price and its hold. */
export function HoldBar({
  offer,
  fareId,
  state,
}: {
  offer: Offer;
  fareId: FareId;
  state: HoldState;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <GlassView testID="hold-bar" style={[styles.bar, { bottom: Math.max(bottom, 12) }]}>
      {state.status === 'held' ? (
        <HeldFare hold={state.hold} secondsLeft={state.secondsLeft} />
      ) : (
        <FareToHold offer={offer} fareId={fareId} state={state} />
      )}
    </GlassView>
  );
}

function HeldFare({ hold, secondsLeft }: { hold: TimedHold; secondsLeft: number }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const held = t('held', { price: texts.price(hold.price) });
  const minutesLeft = t('minutesLeft', { count: Math.floor(secondsLeft / 60) });
  return (
    <View style={styles.row}>
      <View
        accessible
        accessibilityLabel={t('heldLabel', { held, minutesLeft })}
        style={[styles.row, styles.texts]}
      >
        <TimeLeft seconds={secondsLeft} />
        <View style={styles.texts}>
          <Text style={styles.held}>{held}</Text>
          <Text style={styles.secondary}>
            {t('until', { time: texts.deviceTime(hold.endsAt) })}
          </Text>
        </View>
      </View>
      <PillButton
        label={t('continue')}
        onPress={() => {
          router.push({ pathname: '/search/holds/[holdId]', params: { holdId: hold.id } });
        }}
      />
    </View>
  );
}

type OpenState = Exclude<HoldState, { status: 'held' }>;

function FareToHold({ offer, fareId, state }: { offer: Offer; fareId: FareId; state: OpenState }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const { price } = fareOf(offer.fares, fareId);
  const notice = noticeOf(state);
  return (
    <>
      {notice ? <Text style={styles.notice}>{t(notice)}</Text> : null}
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={styles.price}>{texts.price(price)}</Text>
          <Text style={styles.secondary}>
            {t('pricedFor', { currency: price.currency, adults: texts.adults(offer.adults) })}
          </Text>
        </View>
        <HoldButton offer={offer} state={state} />
      </View>
    </>
  );
}

function noticeOf({ status }: OpenState) {
  if (status === 'failed') return 'holdFailed';
  if (status === 'price-changed') return 'priceChanged';
  if (status === 'ended') return 'ended';
  return undefined;
}

function HoldButton({ offer, state }: { offer: Offer; state: OpenState }) {
  const { t } = useTranslation('offer');
  if (state.status === 'pending') return <PillButton label={t('holding')} disabled />;
  if (state.status === 'failed') return <PillButton label={t('tryAgain')} onPress={state.retry} />;
  if (offer.seatsLeft === 0) return <PillButton label={t('soldOut')} disabled />;
  if (offer.seatsLeft < offer.adults) return <PillButton label={t('notEnoughSeats')} disabled />;
  return <PillButton label={t('hold')} onPress={state.place} />;
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 12,
    right: 12,
    gap: 8,
    paddingVertical: 12,
    paddingLeft: 20,
    paddingRight: 12,
    borderRadius: 32,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texts: { flex: 1 },
  notice: { fontSize: 13, fontWeight: '600', color: PlatformColor('systemRed') },
  held: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  price: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: PlatformColor('label'),
  },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
});
