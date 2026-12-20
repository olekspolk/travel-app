import { createSlice, type Dispatch, type PayloadAction } from '@reduxjs/toolkit';
import { Settings } from 'react-native';

export const APPEARANCES = ['system', 'light', 'dark'] as const;

/** What the traveller chose in the settings, or what holds until they do (docs/specs/settings.md). */
export type Preferences = {
  appearance: (typeof APPEARANCES)[number];
};

/** The value iOS keeps for a preference; undefined without one, or for one the app doesn't know. */
function stored<Value>(key: keyof Preferences, known: readonly Value[]): Value | undefined {
  const value: unknown = Settings.get(key);
  return known.find((each) => each === value);
}

export const preferencesSlice = createSlice({
  name: 'preferences',
  // Read when the store is made, so the first screen already follows them.
  initialState: (): Preferences => ({
    appearance: stored('appearance', APPEARANCES) ?? 'system',
  }),
  reducers: {
    chosen: (state, { payload }: PayloadAction<Partial<Preferences>>) => ({ ...state, ...payload }),
  },
  selectors: {
    selectPreferences: (state) => state,
  },
});

export const { selectPreferences } = preferencesSlice.selectors;

/** Applies the traveller's choice, and keeps it for the next start of the app. */
export const choose = (choice: Partial<Preferences>) => (dispatch: Dispatch) => {
  Settings.set(choice);
  dispatch(preferencesSlice.actions.chosen(choice));
};
