import type { Offer } from '@contrail/contract';
import { Host, Image } from '@expo/ui/swift-ui';
import { useTranslation } from 'react-i18next';
import { Alert, PlatformColor, Pressable, StyleSheet } from 'react-native';

import { endsOf } from '@/shared';

import { LIST_CURRENCY, useRemoveMutation, useSavedQuery, useSaveMutation } from './api';
import { shownFlights } from './saved-list';

/** Whether the offer is saved, and the tap that changes it. */
function useSaving(offer: Offer) {
  const { t } = useTranslation('saved');
  const { loaded, saved, busy, refetch } = useSavedQuery(LIST_CURRENCY, {
    refetchOnReconnect: true,
    selectFromResult: ({ data: list, isFetching }) => ({
      loaded: list !== undefined,
      saved: list ? shownFlights(list).some((flight) => flight.offer.id === offer.id) : false,
      busy: list ? list.changes[offer.id] !== undefined : isFetching,
    }),
  });
  const [save] = useSaveMutation();
  const [remove] = useRemoveMutation();
  const toggle = async () => {
    // Without the list nobody knows what a tap would mean, so it loads the list first.
    if (!loaded) {
      await refetch();
      return;
    }
    const { error } = saved ? await remove(offer.id) : await save(offer);
    if (error) Alert.alert(t(saved ? 'removeFailed' : 'saveFailed'));
  };
  return { saved, busy, toggle };
}

/** The heart that saves an offer or removes it from the saved ones (docs/specs/saved.md). */
export function SaveButton({ offer }: { offer: Offer }) {
  const { t } = useTranslation('saved');
  const { saved, busy, toggle } = useSaving(offer);
  const flight = endsOf(offer).first.flightNumber;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(saved ? 'remove' : 'save', { flight })}
      disabled={busy}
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
