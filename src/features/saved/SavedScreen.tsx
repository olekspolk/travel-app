import { Host, List } from '@expo/ui/swift-ui';
import { listStyle } from '@expo/ui/swift-ui/modifiers';
import { skipToken } from '@reduxjs/toolkit/query';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { CardSkeletons, Message, useFlightTexts } from '@/shared';
import { selectPreferences, useAppSelector } from '@/store';

import { useSavedQuery } from './api';
import { isPending, shownFlights, type SavedList } from './saved-list';
import { SavedRow } from './SavedRow';
import { UndoBar } from './UndoBar';
import { useRemoval } from './use-removal';
import { useSavedTabShown } from './use-saved-tab-shown';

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
  // The tab bar mounts every tab at the start: this one asks for the list, and keeps it live, only
  // while it is shown. `data` would keep the flights last shown while
  // the list loads again, but nothing would record a change to them.
  const shown = useSavedTabShown();
  const { currency } = useAppSelector(selectPreferences);
  const {
    currentData: list,
    isFetching,
    isError,
    refetch,
  } = useSavedQuery(shown ? currency : skipToken, { refetchOnReconnect: true });
  if (list) return <SavedFlights list={list} />;
  if (isFetching) return <CardSkeletons label={t('loading')} cards={3} />;
  if (isError) {
    return (
      <Message text={t('loadFailed')} action={{ label: t('shared:tryAgain'), onPress: refetch }} />
    );
  }
  return null;
}

/** The flights, or how to save one, and Undo for the one just removed. */
function SavedFlights({ list }: { list: SavedList }) {
  const { t } = useTranslation('saved');
  const { route } = useFlightTexts();
  const { removed, remove, undo } = useRemoval();
  const flights = shownFlights(list);
  return (
    <>
      {flights.length === 0 ? (
        <Message text={t('none')} detail={t('howToSave')} />
      ) : (
        // The system's list, which scrolls under the glass bars and swipes its rows.
        <Host style={styles.list}>
          <List modifiers={[listStyle('plain')]}>
            {flights.map((flight) => (
              <SavedRow
                key={flight.offer.id}
                flight={flight}
                pending={isPending(list, flight.offer.id)}
                onRemove={() => {
                  void remove(flight);
                }}
              />
            ))}
          </List>
        </Host>
      )}
      {removed ? (
        <UndoBar
          route={route(removed.offer)}
          pending={isPending(list, removed.offer.id)}
          onUndo={() => undo(removed)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ list: { flex: 1 } });
