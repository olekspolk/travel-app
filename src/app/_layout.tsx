import { DarkTheme, DefaultTheme, ThemeProvider, useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';
import { useColorScheme } from 'react-native';

import { offerStrings } from '@/features/offer';
import { PriceDrops, savedStrings } from '@/features/saved';
import { searchStrings } from '@/features/search';
import { settingsStrings, useAppearance } from '@/features/settings';
import { TranslationProvider } from '@/i18n';
import { useNotificationTaps } from '@/notifications';
import { sharedStrings } from '@/shared';
import { StoreProvider } from '@/store';

// Catches render errors in any route that doesn't export its own ErrorBoundary.
export { ErrorBoundary } from 'expo-router';

const namespaces = {
  shared: sharedStrings,
  search: searchStrings,
  offer: offerStrings,
  saved: savedStrings,
  settings: settingsStrings,
};

export default function RootLayout() {
  return (
    <StoreProvider>
      <TranslationProvider namespaces={namespaces}>
        <App />
      </TranslationProvider>
    </StoreProvider>
  );
}

/** The tabs, in the appearance the traveller chose, opened where a notice they tapped leads. */
function App() {
  useAppearance();
  useNotificationTaps();
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider value={theme}>
      <Tabs />
      <PriceDrops />
    </ThemeProvider>
  );
}

/** The system's tab bar, each tab named as its first screen is. */
function Tabs() {
  const { t } = useTranslation();
  // An offer and the review of its hold take the whole screen: their actions replace the tabs.
  const hidesTabs = useSegments().some((each) => each === '[offerId]' || each === '[holdId]');
  return (
    <NativeTabs hidden={hidesTabs}>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>{t('search:title')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Label>{t('saved:title')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="heart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>{t('settings:title')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
