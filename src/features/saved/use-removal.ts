import type { SavedFlight } from '@contrail/contract';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { useRemoveMutation, useRestoreMutation } from './api';

/** How long Undo stays once the flight is removed. */
const UNDO_MS = 5_000;

/** Removes saved flights, and puts the last one back while there is time to. */
export function useRemoval() {
  const { t } = useTranslation('saved');
  const [last, setLast] = useState<{ flight: SavedFlight }>();
  const [removeFlight] = useRemoveMutation();
  const [restoreFlight] = useRestoreMutation();

  const remove = async (flight: SavedFlight) => {
    const removal = { flight };
    // Another flight may have been removed since: its Undo stays.
    const forget = () => {
      setLast((current) => (current === removal ? undefined : current));
    };
    setLast(removal);
    const { error } = await removeFlight(flight.offer.id);
    if (error) {
      forget();
      Alert.alert(t('removeFailed'));
    } else {
      setTimeout(forget, UNDO_MS);
    }
  };
  const undo = async (flight: SavedFlight) => {
    setLast(undefined);
    const { error } = await restoreFlight(flight);
    if (error) Alert.alert(t('undoFailed'));
  };
  return { removed: last?.flight, remove, undo };
}
