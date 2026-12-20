import { router } from 'expo-router';
import { act } from 'expo-router/testing-library';

import { chooseInNativePicker } from './native-controls';

/** Goes to the Settings tab and picks US dollars there. */
export async function pickUsDollars() {
  await act(() => router.navigate('/settings'));
  await chooseInNativePicker('currency', 'USD');
}
