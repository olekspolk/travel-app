import type { Offer } from '@contrail/contract';
import { skipToken } from '@reduxjs/toolkit/query';
import { router, Stack, useNavigation } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlatformColor, ScrollView, StyleSheet, Text, View } from 'react-native';

import { cardStyles, CardSkeletons, endsOf, Message, PillButton, useFlightTexts } from '@/shared';

import { useOfferQuery } from './api';
import { useHoldQuery, useReleaseHoldMutation, type TimedHold } from './hold-api';
import { dateOf } from './offer-fares';
import { ReleaseButton } from './ReleaseButton';
import { TimeLeft } from './TimeLeft';
import { useIsRunning, useSecondsLeft } from './use-seconds-left';

/** A held fare, summed up before booking (docs/specs/offer.md, rules 19–22). */
export function ReviewScreen({ holdId }: { holdId: string }) {
  const { t } = useTranslation('offer');
  return (
    <>
      <Stack.Title>{t('reviewTrip')}</Stack.Title>
      <HoldAnswer holdId={holdId} />
    </>
  );
}

/** Skeletons while the hold and its offer load, the review, or why there is none. */
function HoldAnswer({ holdId }: { holdId: string }) {
  const { t } = useTranslation('offer');
  const hold = useHoldQuery(holdId, { refetchOnReconnect: true });
  const held = hold.currentData?.kind === 'found' ? hold.currentData.hold : undefined;
  const offer = useOfferQuery(
    held ? { offerId: held.offerId, currency: held.price.currency } : skipToken,
  );
  if (hold.currentData?.kind === 'not-found') return <Message text={t('holdNotAvailable')} />;
  if (offer.currentData?.kind === 'not-found') return <Message text={t('notAvailable')} />;
  if (held && offer.currentData) return <Review hold={held} offer={offer.currentData.offer} />;
  if (hold.isFetching || offer.isFetching) {
    return <CardSkeletons label={t('loadingHold')} cards={2} />;
  }
  const loadAgain = () => {
    if (hold.isError) void hold.refetch();
    if (offer.isError) void offer.refetch();
  };
  return (
    <Message text={t('holdLoadFailed')} action={{ label: t('tryAgain'), onPress: loadAgain }} />
  );
}

function Review({ hold, offer }: { hold: TimedHold; offer: Offer }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const running = useIsRunning(hold);
  const navigation = useNavigation();
  // Shared by every review of this hold, so leaving and coming back can't release it twice.
  const [release, releasing] = useReleaseHoldMutation({ fixedCacheKey: `release ${hold.id}` });
  // The API ends the hold before it answers, and the offer takes this screen's place after that.
  const [leaving, setLeaving] = useState(false);
  const pending = releasing.isLoading || leaving;
  const toOffer = () => {
    router.dismissTo({ pathname: '/search/offers/[offerId]', params: { offerId: offer.id } });
  };
  if (!running && !pending) {
    const time = texts.deviceTime(hold.endsAt);
    return (
      <Message
        text={hold.status === 'released' ? t('ended') : t('endedAt', { time })}
        action={{ label: t('seeCurrentPrice'), onPress: toOffer }}
      />
    );
  }
  const releaseHold = async () => {
    setLeaving(true);
    const result = await release({ holdId: hold.id, offerId: offer.id });
    if (result.error) setLeaving(false);
    else if (navigation.isFocused()) toOffer();
  };
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
      <Countdown hold={hold} />
      <TripCard hold={hold} offer={offer} />
      <View style={[cardStyles.shape, styles.row]}>
        <Text style={styles.total}>{t('total', { currency: hold.price.currency })}</Text>
        <Text style={styles.total}>{texts.price(hold.price)}</Text>
      </View>
      <PillButton label={t('continueToPayment')} disabled />
      <Text style={[styles.secondary, styles.centered]}>{t('noBooking')}</Text>
      {releasing.isError ? (
        <Text style={[styles.failure, styles.centered]}>{t('releaseFailed')}</Text>
      ) : null}
      <ReleaseButton pending={pending} onRelease={releaseHold} />
    </ScrollView>
  );
}

function Countdown({ hold }: { hold: TimedHold }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const secondsLeft = useSecondsLeft(hold);
  return (
    <View style={styles.row}>
      <TimeLeft seconds={secondsLeft} />
      <Text style={styles.secondary}>{t('until', { time: texts.deviceTime(hold.endsAt) })}</Text>
    </View>
  );
}

function TripCard({ hold, offer }: { hold: TimedHold; offer: Offer }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const { first, last } = endsOf(offer);
  const { adults, cabin } = offer;
  const times = t('times', {
    departure: texts.clockTime(first.departure.at),
    from: first.from,
    arrival: texts.arrivalTime(first.departure.at, last.arrival.at),
    to: last.to,
  });
  return (
    <View style={[cardStyles.shape, styles.trip]}>
      <Text style={styles.route}>{t('route', { from: first.fromCity, to: last.toCity })}</Text>
      <Text style={styles.detail}>{texts.trip({ date: dateOf(offer), adults, cabin })}</Text>
      <Text style={styles.detail}>{times}</Text>
      <Text style={styles.detail}>
        {t('heldFare', {
          airline: offer.airline.name,
          flight: first.flightNumber,
          fare: t(hold.fareId),
        })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: 12, padding: 16 },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  trip: { gap: 6 },
  route: { fontSize: 20, fontWeight: '700', color: PlatformColor('label') },
  detail: { fontSize: 15, color: PlatformColor('secondaryLabel') },
  total: { fontSize: 17, fontWeight: '700', color: PlatformColor('label') },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  failure: { fontSize: 15, fontWeight: '600', color: PlatformColor('systemRed') },
  centered: { textAlign: 'center' },
});
