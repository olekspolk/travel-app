import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';

/** The Search tab's first screen: only its large title until the feature lands. */
export function SearchScreen() {
  return (
    <>
      <Stack.Title large>Search</Stack.Title>
      <ScrollView contentInsetAdjustmentBehavior="automatic" />
    </>
  );
}
