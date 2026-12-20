import { DarkTheme, DefaultTheme, ThemeProvider, useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { offerStrings } from '@/features/offer';
import { savedStrings } from '@/features/saved';
import { searchStrings } from '@/features/search';
import { TranslationProvider } from '@/i18n';
import { sharedStrings } from '@/shared';
import { StoreProvider } from '@/store';

// Catches render errors in any route that doesn't export its own ErrorBoundary.
export { ErrorBoundary } from 'expo-router';

const namespaces = {
  shared: sharedStrings,
  search: searchStrings,
  offer: offerStrings,
  saved: savedStrings,
};

export default function RootLayout() {
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  // An offer and the review of its hold take the whole screen: their actions replace the tabs.
  const hidesTabs = useSegments().some((each) => each === '[offerId]' || each === '[holdId]');
  return (
    <StoreProvider>
      <TranslationProvider namespaces={namespaces}>
        <ThemeProvider value={theme}>
          <NativeTabs hidden={hidesTabs}>
            <NativeTabs.Trigger name="search">
              <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="magnifyingglass" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="saved">
              <NativeTabs.Trigger.Label>Saved</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="heart" />
            </NativeTabs.Trigger>
            <NativeTabs.Trigger name="settings">
              <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
              <NativeTabs.Trigger.Icon sf="gearshape" />
            </NativeTabs.Trigger>
          </NativeTabs>
        </ThemeProvider>
      </TranslationProvider>
    </StoreProvider>
  );
}
