import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';

/** The Settings tab's first screen: only its large title until the feature lands. */
export function SettingsScreen() {
  return (
    <>
      <Stack.Title large>Settings</Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" />
    </>
  );
}
