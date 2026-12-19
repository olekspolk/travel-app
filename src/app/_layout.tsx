import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { StoreProvider } from '@/store';

// Catches render errors in any route that doesn't export its own ErrorBoundary.
export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <StoreProvider>
      <Stack />
      <StatusBar style="auto" />
    </StoreProvider>
  );
}
