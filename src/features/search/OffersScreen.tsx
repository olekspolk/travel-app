import type { SearchQuery } from '@contrail/contract';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, PlatformColor, Pressable, StyleSheet, Text, View } from 'react-native';

import { useLocale } from '@/i18n';

import { useSearchQuery } from './api';
import { formatSearchDate } from './format';
import { LiveStatus } from './LiveStatus';
import { OfferCard } from './OfferCard';
import { orderOffers, type Order } from './offer-order';
import { OrderPicker } from './OrderPicker';
import { OfferSkeletons } from './OfferSkeletons';
import { searchOfLink } from './search-link';

type Params = Record<string, string | string[] | undefined>;

/** The offers of the search a link asks for (docs/specs/search.md, rules 11–20). */
export function OffersScreen({ params }: { params: Params }) {
  const { t } = useTranslation('search');
  const search = searchOfLink(params);
  if (!search) return <Message text={t('incompleteLink')} />;
  return <SearchOffers search={search} />;
}

function SearchOffers({ search }: { search: SearchQuery }) {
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
  const locale = useLocale();
  const { data, isLoading, isError, refetch } = useSearchQuery(search, {
    refetchOnReconnect: true,
  });
  const [order, setOrder] = useState<Order>('best');
  if (isLoading) return <OfferSkeletons />;
  if (isError || !data) {
    return <Message text={t('loadFailed')} action={{ label: t('tryAgain'), onPress: refetch }} />;
  }
  const summary = t('searchSummary', {
    date: formatSearchDate(search.date, locale),
    adults: t('adults', { count: search.adults }),
    cabin: t(search.cabin),
  });
  return (
    <FlatList
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.list}
      data={orderOffers(data.offers, order)}
      keyExtractor={(offer) => offer.id}
      renderItem={({ item }) => <OfferCard offer={item} firstPrice={data.firstPrices[item.id]} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.summary}>{summary}</Text>
          <LiveStatus />
          <OrderPicker order={order} onChange={setOrder} />
        </View>
      }
      ListEmptyComponent={<Text style={styles.message}>{t('noFlights')}</Text>}
    />
  );
}

function Message({
  text,
  action,
}: {
  text: string;
  action?: { label: string; onPress: () => unknown };
}) {
  return (
    <View style={styles.centered}>
      <Text style={styles.message}>{text}</Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.button}>
          <Text style={styles.buttonText}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12, padding: 16 },
  header: { gap: 12 },
  summary: { fontSize: 15, color: PlatformColor('secondaryLabel') },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 },
  message: { fontSize: 17, textAlign: 'center', color: PlatformColor('label') },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: PlatformColor('systemBlue'),
  },
  buttonText: { fontSize: 17, fontWeight: '600', color: 'white' },
});
