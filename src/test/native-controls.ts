import { fireEvent, screen } from '@testing-library/react-native';

/**
 * Picks `value` in a SwiftUI picker from `@expo/ui`, as iOS reports it. Its options are native
 * views with no text in the test renderer, so the picker is found by its `testID`.
 */
export async function chooseInNativePicker(testID: string, value: string | number) {
  await fireEvent(screen.getByTestId(testID), 'selectionChange', {
    nativeEvent: { selection: value },
  });
}
