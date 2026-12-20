import type { Offer } from '@contrail/contract';
import { useTranslation } from 'react-i18next';

import { askToNotify, notify } from '@/notifications';
import { endsOf, useFlightTexts } from '@/shared';
import { selectPreferences, useAppSelector } from '@/store';

import type { TimedHold } from './hold-api';

const BEFORE_END_MS = 5 * 60_000;

/** Sets a reminder before a hold of the offer ends, if the traveller wants them (docs/specs/settings.md). */
export function useHoldReminder(offer: Offer) {
  const { t } = useTranslation('offer');
  const texts = useFlightTexts();
  const { holdReminders } = useAppSelector(selectPreferences);
  return async ({ id, price, endsAt }: TimedHold) => {
    if (!holdReminders) return;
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
