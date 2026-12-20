import type { Fare, FareId, Offer } from '@contrail/contract';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlatformColor, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CardSkeletons, endsOf, Message, useFlightTexts } from '@/shared';

import { useOfferQuery } from './api';
import { useActiveHoldsQuery } from './hold-api';
import { FareList } from './FareList';
import { HoldBar } from './HoldBar';
import { fareOf } from './offer-fares';
import { PriceChangeBanner } from './PriceChangeBanner';
import { SegmentsCard } from './SegmentsCard';
import { useHold } from './use-hold';

/** One offer, to choose a fare of and hold (docs/specs/offer.md, rules 1–18). */
export function OfferScreen({ offerId }: { offerId: string }) {
  const { t } = useTranslation('offer');
  return (
    <>
      {/* Until the offer is there to give its own title, which then takes this one's place. */}
      <Stack.Title>{t('title')}</Stack.Title>
      <OfferAnswer offerId={offerId} />
    </>
  );
}

/** Skeletons while the offer loads, the offer, or why there is none. */
function OfferAnswer({ offerId }: { offerId: string }) {
  const { t } = useTranslation('offer');
  const offer = useOfferQuery({ offerId, currency: 'CAD' }, { refetchOnReconnect: true });
  // Whether a fare is held already decides what the bar offers, so the screen waits for both.
  const holds = useActiveHoldsQuery(offerId);
  if (offer.currentData?.kind === 'not-found') return <Message text={t('notAvailable')} />;
  if (offer.currentData && holds.currentData) return <OfferContent {...offer.currentData} />;
  if (offer.isFetching || holds.isFetching)
    return <CardSkeletons label={t('loadingFlight')} cards={3} />;
  const loadAgain = () => {
    if (offer.isError) void offer.refetch();
    if (holds.isError) void holds.refetch();
  };
  return <Message text={t('loadFailed')} action={{ label: t('tryAgain'), onPress: loadAgain }} />;
}

function OfferContent({ offer, firstFares }: { offer: Offer; firstFares: Fare[] }) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const [picked, setPicked] = useState<FareId>('standard');
  const state = useHold(offer, picked);
  const fareId = state.status === 'held' ? state.hold.fareId : picked;
  const { first } = endsOf(offer);
  const seats = texts.seats(offer);
  const date = first.departure.at.slice(0, 'YYYY-MM-DD'.length);
  return (
    <>
      <Stack.Title asChild>
        <View style={styles.title}>
          <Text style={styles.flight}>{first.flightNumber}</Text>
          <Text style={styles.secondary}>{offer.airline.name}</Text>
        </View>
      </Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.page}>
        <Text style={styles.trip}>
          {texts.trip({ date, adults: offer.adults, cabin: offer.cabin })}
        </Text>
        {state.status === 'held' ? null : (
          <PriceChangeBanner
            fareId={fareId}
            price={fareOf(offer.fares, fareId).price}
            firstPrice={fareOf(firstFares, fareId).price}
          />
        )}
        <SegmentsCard segments={offer.segments} />
        <View style={styles.fareHeader}>
          <Text accessibilityRole="header" style={styles.heading}>
            {t('fare')}
          </Text>
          <Text style={[styles.secondary, seats.few && styles.fewSeats]}>{seats.text}</Text>
        </View>
        <FareList
          fares={offer.fares}
          chosen={fareId}
          locked={state.status === 'held' || state.status === 'pending'}
          onChoose={setPicked}
        />
      </ScrollView>
      <HoldBar offer={offer} fareId={fareId} state={state} />
    </>
  );
}

const styles = StyleSheet.create({
  title: { alignItems: 'center' },
  flight: { fontSize: 17, fontWeight: '600', color: PlatformColor('label') },
  secondary: { fontSize: 13, color: PlatformColor('secondaryLabel') },
  page: { gap: 12, padding: 16, paddingBottom: 120 },
  trip: { fontSize: 15, color: PlatformColor('secondaryLabel') },
  fareHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  heading: { fontSize: 20, fontWeight: '700', color: PlatformColor('label') },
  fewSeats: { color: PlatformColor('systemRed') },
});
