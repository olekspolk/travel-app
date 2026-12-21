import type { Offer } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';

import { askToNotify, notify, takeBack, takeBackAllSet } from '@/notifications';
import { endsOf, useFlightTexts } from '@/shared';
import { selectPreferences, useAppStore } from '@/store';

import type { TimedHold } from './hold-api';

const BEFORE_END_MS = 5 * 60_000;

// A reminder is a notice with its hold's id.

/** Takes back the reminder of a hold that was released. */
export const takeBackReminder = (holdId: string) => takeBack(holdId);

/** Takes back every reminder: the app sets no other notices for later. */
export const takeBackHoldReminders = () => takeBackAllSet();

/** Sets a reminder before a hold of the offer ends, if the traveller wants them (docs/specs/settings.md). */
export function useHoldReminder(offer: Offer) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const store = useAppStore();
  return async ({ id, price, endsAt }: TimedHold) => {
    // As it is now: the traveller may have switched it since they asked for the hold.
    if (!selectPreferences(store.getState()).holdReminders) return;
    await askToNotify();
    const at = endsAt - BEFORE_END_MS;
    // A hold made by a request that got its answer only on a later try may be about to end.
    if (at <= Date.now()) return;
    await notify({
      id,
      title: t('endsSoon'),
      body: t('endsSoonDetail', {
        price: texts.price(price),
        flight: endsOf(offer).first.flightNumber,
        route: texts.route(offer),
        time: texts.deviceTime(endsAt),
      }),
      link: `/search/holds/${id}`,
      at,
    });
  };
}
