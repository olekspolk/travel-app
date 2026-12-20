import { skipToken } from '@reduxjs/toolkit/query';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { notify, useNotificationPermission } from '@/notifications';
import { useFlightTexts } from '@/shared';
import { selectPreferences, useAppSelector } from '@/store';

import { useSavedQuery } from './api';
import { newlyCheaper, shownFlights } from './saved-list';
import { useSavedTabShown } from './use-saved-tab-shown';

/** The saved flights, followed on every tab while the traveller wants to hear of a price that fell. */
function useFollowedFlights() {
  const { currency, priceDrops } = useAppSelector(selectPreferences);
  const follows = useNotificationPermission() === 'granted' && priceDrops;
  const { currentData: list } = useSavedQuery(follows ? currency : skipToken, {
    refetchOnReconnect: true,
  });
  return list && shownFlights(list);
}

/** Notifies of saved flights whose price fell below the saved one (docs/specs/settings.md). Shows nothing. */
export function PriceDrops() {
  const { t } = useTranslation('saved');
  const texts = useFlightTexts();
  const flights = useFollowedFlights();
  const seen = useRef(flights);
  const tabShown = useSavedTabShown();
  useEffect(() => {
    const dropped = flights && seen.current ? newlyCheaper(flights, seen.current) : [];
    seen.current = flights;
    // The Saved tab shows the new price itself.
    if (tabShown) return;
    for (const { offer, savedPrice } of dropped) {
      void notify({
        id: offer.id,
        title: t('dropped'),
        body: t('droppedDetail', {
          route: texts.route(offer),
          date: texts.departureDate(offer),
          price: texts.price(offer.price),
          less: texts.priceChange(offer.price, savedPrice)?.amount,
        }),
        link: `/saved/offers/${offer.id}`,
      });
    }
  }, [flights, tabShown, t, texts]);
  return null;
}
