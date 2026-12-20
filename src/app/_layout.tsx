import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { searchStrings } from '@/features/search';
import { TranslationProvider } from '@/i18n';
import { sharedStrings } from '@/shared';
import { StoreProvider } from '@/store';

// Catches render errors in any route that doesn't export its own ErrorBoundary.
export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  const theme = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <StoreProvider>
      <TranslationProvider namespaces={{ shared: sharedStrings, search: searchStrings }}>
        <ThemeProvider value={theme}>
          <NativeTabs>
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
