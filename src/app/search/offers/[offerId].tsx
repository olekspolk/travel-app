import { useLocalSearchParams } from 'expo-router';

import { OfferScreen } from '@/features/offer';

export default function OfferRoute() {
  const { offerId } = useLocalSearchParams<{ offerId: string }>();
  return <OfferScreen offerId={offerId} tab="search" />;
}
