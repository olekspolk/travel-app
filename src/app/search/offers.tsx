import { useLocalSearchParams } from 'expo-router';

import { OffersScreen } from '@/features/search';

export default function OffersRoute() {
  return <OffersScreen params={useLocalSearchParams()} />;
}
