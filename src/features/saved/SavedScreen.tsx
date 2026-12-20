import type { SavedFlight } from '@contrail/contract';
import { Host, List } from '@expo/ui/swift-ui';
import { listStyle } from '@expo/ui/swift-ui/modifiers';
import { skipToken } from '@reduxjs/toolkit/query';
import { Stack, useIsFocused } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { CardSkeletons, Message } from '@/shared';

import { LIST_CURRENCY, useSavedQuery } from './api';
import { shownFlights } from './saved-list';
import { SavedRow } from './SavedRow';

/** The flights the traveller follows (docs/specs/saved.md). */
export function SavedScreen() {
  const { t } = useTranslation('saved');
  return (
    <>
      <Stack.Title large>{t('title')}</Stack.Title>
      <SavedAnswer />
    </>
  );
}

/** Skeletons while the list loads, the list, or why there is none. */
function SavedAnswer() {
  const { t } = useTranslation('saved');
  // The tab bar mounts every tab at the start: the list loads, and stays live, only while it is
  // shown. `data` keeps the flights last shown, for when the traveller comes back.
  const shown = useIsFocused();
  const {
    data: list,
    isFetching,
    isError,
    refetch,
  } = useSavedQuery(shown ? LIST_CURRENCY : skipToken, { refetchOnReconnect: true });
  if (list) return <SavedFlights flights={shownFlights(list)} />;
  if (isFetching) return <CardSkeletons label={t('loading')} cards={3} />;
  if (isError) {
    return <Message text={t('loadFailed')} action={{ label: t('tryAgain'), onPress: refetch }} />;
  }
  return null;
}

/** The system's list, which scrolls under the glass bars. */
function SavedFlights({ flights }: { flights: SavedFlight[] }) {
  const { t } = useTranslation('saved');
  if (flights.length === 0) return <Message text={t('none')} detail={t('howToSave')} />;
  return (
    <Host style={styles.list}>
      <List modifiers={[listStyle('plain')]}>
        {flights.map((flight) => (
          <SavedRow key={flight.offer.id} flight={flight} />
        ))}
      </List>
    </Host>
  );
}

const styles = StyleSheet.create({ list: { flex: 1 } });
