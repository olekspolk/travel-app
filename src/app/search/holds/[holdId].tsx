import { useLocalSearchParams } from 'expo-router';

import { ReviewScreen } from '@/features/offer';

export default function HoldRoute() {
  const { holdId } = useLocalSearchParams<{ holdId: string }>();
  return <ReviewScreen holdId={holdId} tab="search" />;
}
