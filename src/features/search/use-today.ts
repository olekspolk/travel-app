import { useEffect, useState } from 'react';

import { onForeground } from '@/shared';

import { calendarDateOf } from './search-form';

/**
 * Today's date on the device's calendar, "2027-01-15". It is read again each time the app comes
 * back to the foreground, since an app left open overnight wakes on a later day.
 */
export function useToday(): string {
  const [today, setToday] = useState(() => calendarDateOf(new Date()));
  useEffect(
    () =>
      onForeground(() => {
        setToday(calendarDateOf(new Date()));
      }),
    [],
  );
  return today;
}
