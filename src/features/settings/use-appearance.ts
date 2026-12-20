import { useLayoutEffect } from 'react';
import { Appearance } from 'react-native';

import { selectPreferences, useAppSelector } from '@/store';

/** Gives the whole app, the system's bars and controls too, the appearance the traveller chose. */
export function useAppearance() {
  const { appearance } = useAppSelector(selectPreferences);
  // Before the screen is drawn, so it doesn't show in the system's appearance first.
  useLayoutEffect(() => {
    Appearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
  }, [appearance]);
}
