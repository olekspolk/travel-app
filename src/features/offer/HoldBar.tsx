import type { FareId, Offer } from '@contrail/contract';
import { GlassView } from 'expo-glass-effect';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlatformColor, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillButton, useFlightTexts } from '@/shared';

import type { TimedHold } from './hold-api';
import { fareOf } from './offer-fares';
import type { Tab } from './tab';
import { TimeLeft } from './TimeLeft';
import type { HoldState, OpenState } from './use-hold';
import { useSecondsLeft } from './use-seconds-left';

/** The glass bar at the bottom: the chosen fare's price and its hold. */
export function HoldBar({
  offer,
  fareId,
  state,
  tab,
}: {
  offer: Offer;
  fareId: FareId;
  state: HoldState;
  tab: Tab;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <GlassView testID="hold-bar" style={[styles.bar, { bottom: Math.max(bottom, 12) }]}>
      {state.status === 'held' ? (
        <HeldFare hold={state.hold} tab={tab} />
      ) : (
        <FareToHold offer={offer} fareId={fareId} state={state} />
      )}
    </GlassView>
  );
}

function HeldFare({ hold, tab }: { hold: TimedHold; tab: Tab }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  return (
    <View style={styles.row}>
      <HeldTime
        hold={hold}
        held={t('held', { price: texts.price(hold.price) })}
        until={t('until', { time: texts.deviceTime(hold.endsAt) })}
      />
      <PillButton
        label={t('continue')}
        onPress={() => {
          router.push({ pathname: `/${tab}/holds/[holdId]`, params: { holdId: hold.id } });
        }}
      />
    </View>
  );
}

/** The part of the bar that changes every second. */
function HeldTime({ hold, held, until }: { hold: TimedHold; held: string; until: string }) {
  const { t } = useTranslation('offer');
  const secondsLeft = useSecondsLeft(hold);
  const minutesLeft = t('minutesLeft', { count: Math.floor(secondsLeft / 60) });
  return (
    <View
      accessible
      accessibilityLabel={t('heldLabel', { held, minutesLeft })}
      style={[styles.row, styles.texts]}
    >
      <TimeLeft seconds={secondsLeft} />
      <View style={styles.texts}>
        <Text style={styles.held}>{held}</Text>
        <Text style={styles.secondary}>{until}</Text>
      </View>
    </View>
  );
}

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
