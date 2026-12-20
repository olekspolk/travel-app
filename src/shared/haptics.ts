import { notificationAsync, NotificationFeedbackType, selectionAsync } from 'expo-haptics';

import { selectPreferences, useAppSelector } from '@/store';

/** The taps the phone gives for what the traveller does, unless they switched them off. */
export function useHaptics() {
  const { haptics } = useAppSelector(selectPreferences);
  const give = (tap: () => Promise<void>) => {
    if (haptics) void tap();
  };
  return {
    /** The traveller changed a choice. */
    picked: () => {
      give(selectionAsync);
    },
    /** What they asked for was done, or wasn't. */
    answered: (done: boolean) => {
      const { Success, Error } = NotificationFeedbackType;
      give(() => notificationAsync(done ? Success : Error));
    },
  };
}
