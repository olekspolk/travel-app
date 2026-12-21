import type { SearchQuery } from '@travel-app/contract';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, PlatformColor, StyleSheet, Text, View } from 'react-native';

import { CardSkeletons, Message, useFlightTexts } from '@/shared';
import { selectPreferences, useAppSelector } from '@/store';

import { useSearchQuery } from './api';
import { LiveStatus } from './LiveStatus';
import { OfferCard } from './OfferCard';
import { orderOffers, type Order } from './offer-order';
import { OrderPicker } from './OrderPicker';
import { searchOfLink, type LinkParams } from './search-link';

/** The offers of the search a link asks for (docs/specs/search.md, rules 11–20). */
export function OffersScreen({ params }: { params: LinkParams }) {
  const { t } = useTranslation('search');
  const { currency } = useAppSelector(selectPreferences);
  const search = searchOfLink(params, currency);
  if (!search) return <Message text={t('incompleteLink')} />;
  return (
    <>
      <Stack.Title>{`${search.from} → ${search.to}`}</Stack.Title>
      <SearchOffersContent search={search} />
    </>
  );
}

/** Skeletons while the search loads, its offers, or what went wrong. */
function SearchOffersContent({ search }: { search: SearchQuery }) {
  const { t } = useTranslation('search');
  const { trip } = useFlightTexts();
  // currentData is for this search only, so another search's offers never show under its title.
  const { currentData, isFetching, refetch } = useSearchQuery(search, {
    refetchOnReconnect: true,
  });
  const [order, setOrder] = useState<Order>('best');
  // A reload, even a failed one, keeps the offers already shown.
  if (!currentData) {
    if (isFetching) return <CardSkeletons label={t('loadingFlights')} cards={4} />;
    return (
      <Message text={t('loadFailed')} action={{ label: t('shared:tryAgain'), onPress: refetch }} />
    );
  }
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.list}
      data={orderOffers(currentData.offers, order)}
      keyExtractor={(offer) => offer.id}
      renderItem={({ item }) => (
        <OfferCard offer={item} firstPrice={currentData.firstPrices[item.id]} />
      )}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.summary}>{trip(search)}</Text>
          <LiveStatus />
          <OrderPicker order={order} onChange={setOrder} />
        </View>
      }
      ListEmptyComponent={<Text style={styles.message}>{t('noFlights')}</Text>}
    />
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  header: { gap: 12 },
  summary: { fontSize: 15, color: PlatformColor('secondaryLabel') },
  message: { fontSize: 17, textAlign: 'center', color: PlatformColor('label') },
});
