import { fireEvent, screen } from '@testing-library/react-native';

// SwiftUI controls from `@expo/ui` are native views with no text in the test renderer, so these
// find them by `testID` and send the event iOS would send.

/** Picks `value` in a `Picker`. */
export async function chooseInNativePicker(testID: string, value: string) {
  await fireEvent(screen.getByTestId(testID), 'selectionChange', {
    nativeEvent: { selection: value },
  });
}

/** Picks the day of `date` in a `DatePicker`. */
export async function chooseNativeDate(testID: string, date: Date) {
  await fireEvent(screen.getByTestId(testID), 'dateChange', {
    nativeEvent: { date: date.toISOString() },
  });
}

/** Sets a `Stepper` to `value`. */
export async function stepNativeStepper(testID: string, value: number) {
  await fireEvent(screen.getByTestId(testID), 'valueChange', { nativeEvent: { value } });
}

/** Presses a `Button`, such as one a swipe reveals. */
export async function pressNativeButton(testID: string) {
  await fireEvent(screen.getByTestId(testID), 'buttonPress');
}

/** Switches a `Toggle`. */
export async function switchNativeToggle(testID: string, isOn: boolean) {
  await fireEvent(screen.getByTestId(testID), 'isOnChange', { nativeEvent: { isOn } });
}
