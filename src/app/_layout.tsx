import { DarkTheme, DefaultTheme, ThemeProvider, useSegments } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { offerStrings } from '@/features/offer';
import { searchStrings } from '@/features/search';
import { TranslationProvider } from '@/i18n';
import { sharedStrings } from '@/shared';
import { StoreProvider } from '@/store';

// Catches render errors in any route that doesn't export its own ErrorBoundary.
export { ErrorBoundary } from 'expo-router';

const namespaces = { shared: sharedStrings, search: searchStrings, offer: offerStrings };

export default function RootLayout() {
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  // An offer has a bar of its own at the bottom, in place of the tabs.
  const hasOwnBar = useSegments().some((segment) => segment === '[offerId]');
  return (
    <StoreProvider>
      <TranslationProvider namespaces={namespaces}>
        <ThemeProvider value={theme}>
          <NativeTabs hidden={hasOwnBar}>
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
