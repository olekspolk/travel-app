import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';

/** The Saved tab's first screen: only its large title until the feature lands. */
export function SavedScreen() {
  return (
    <>
      <Stack.Title large>Saved</Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" />
    </>
  );
}
