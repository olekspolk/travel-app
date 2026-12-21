import { Host, Image } from '@expo/ui/swift-ui';
import type { Offer } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';
import { Alert, PlatformColor, Pressable, StyleSheet } from 'react-native';

import { askToNotify } from '@/notifications';
import { endsOf } from '@/shared';
import { selectPreferences, useAppSelector } from '@/store';

import { useRemoveMutation, useSavedQuery, useSaveMutation } from './api';
import { isPending, shownFlights, type SavedList } from './saved-list';

type Status = 'loading' | 'unknown' | 'saved' | 'not-saved' | 'saving' | 'removing';

function statusOf(offerId: string, list: SavedList | undefined, isFetching: boolean): Status {
  if (!list) return isFetching ? 'loading' : 'unknown';
  const saved = shownFlights(list).some(({ offer }) => offer.id === offerId);
  if (isPending(list, offerId)) return saved ? 'saving' : 'removing';
  return saved ? 'saved' : 'not-saved';
}

/** Where the offer stands among the saved flights, and the tap that changes it. */
function useSaving(offer: Offer) {
  const { t } = useTranslation('saved');
  const { currency, priceDrops } = useAppSelector(selectPreferences);
  const { status, refetch } = useSavedQuery(currency, {
    refetchOnReconnect: true,
    selectFromResult: ({ currentData, isFetching }) => ({
      status: statusOf(offer.id, currentData, isFetching),
    }),
  });
  const [save] = useSaveMutation();
  const [remove] = useRemoveMutation();
  const toggle = async () => {
    // Without the list nobody knows what a tap would mean, so it loads the list first.
    if (status === 'unknown') {
      await refetch();
      return;
    }
    const saved = status === 'saved';
    const { error } = saved ? await remove(offer) : await save(offer);
    if (error) Alert.alert(t(saved ? 'removeFailed' : 'saveFailed'));
    else if (!saved && priceDrops) await askToNotify();
  };
  return { status, toggle };
}

const IGNORES_TAPS: Status[] = ['loading', 'saving', 'removing'];

/** The heart that saves an offer or removes it from the saved ones (docs/specs/saved.md). */
export function SaveButton({ offer }: { offer: Offer }) {
  const { t } = useTranslation('saved');
  const { status, toggle } = useSaving(offer);
  const saved = status === 'saved' || status === 'saving';
  const flight = endsOf(offer).first.flightNumber;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(saved ? 'remove' : 'save', { flight })}
      disabled={IGNORES_TAPS.includes(status)}
      onPress={toggle}
      style={styles.button}
    >
      <Host matchContents pointerEvents="none">
        <Image
          systemName={saved ? 'heart.fill' : 'heart'}
          size={20}
          color={PlatformColor(saved ? 'systemRed' : 'secondaryLabel')}
        />
      </Host>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
