import { createSlice, type Dispatch, type PayloadAction } from '@reduxjs/toolkit';
import { CurrencySchema, type Currency } from '@travel-app/contract';
import { getLocales } from 'expo-localization';
import { Settings } from 'react-native';

export const APPEARANCES = ['system', 'light', 'dark'] as const;

/** The languages the app speaks (docs/adr/0006-translations-with-i18next.md). */
export const LANGUAGES = ['en', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];

/** What the traveller chose in the settings, or what holds until they do (docs/specs/settings.md). */
export type Preferences = {
  appearance: (typeof APPEARANCES)[number];
  language: Language;
  currency: Currency;
  haptics: boolean;
  priceDrops: boolean;
  holdReminders: boolean;
};

/** The value iOS keeps for a preference; undefined without one, or for one the app doesn't know. */
function stored<Value>(key: keyof Preferences, known: readonly Value[]): Value | undefined {
  const value: unknown = Settings.get(key);
  return known.find((each) => each === value);
}

/** Whether a switch is on, as every one is at first. One set before a restart comes back as 0 or 1. */
const storedSwitch = (key: keyof Preferences) => stored(key, [false, 0]) === undefined;

/** French when it is the device's first language, English otherwise. */
const deviceLanguage = (): Language => (getLocales().at(0)?.languageCode === 'fr' ? 'fr' : 'en');

export const preferencesSlice = createSlice({
  name: 'preferences',
  // Read when the store is made, so the first screen already follows them.
  initialState: (): Preferences => ({
    appearance: stored('appearance', APPEARANCES) ?? 'system',
    language: stored('language', LANGUAGES) ?? deviceLanguage(),
    currency: stored('currency', CurrencySchema.options) ?? 'CAD',
    haptics: storedSwitch('haptics'),
    priceDrops: storedSwitch('priceDrops'),
    holdReminders: storedSwitch('holdReminders'),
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
