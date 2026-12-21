import type { SavedFlight } from '@travel-app/contract';
import { useTranslation } from 'react-i18next';

import { endsOf, useFlightTexts } from '@/shared';

/** How the price stands to the one saved: "↓ $12 since saved", read aloud as "down $12 since saved". */
type Standing = { tone: 'down' | 'up' | 'same' | 'soldOut'; text: string; spoken: string };

function useStanding({ offer, savedPrice }: SavedFlight): Standing {
  const { t } = useTranslation('saved');
  const { priceChange } = useFlightTexts();
  if (offer.status === 'sold-out') {
    return { tone: 'soldOut', text: t('shared:soldOut'), spoken: t('shared:soldOut') };
  }
  const change = priceChange(offer.price, savedPrice);
  if (!change) return { tone: 'same', text: t('same'), spoken: t('same') };
  const { amount } = change;
  return change.down
    ? { tone: 'down', text: t('wentDown', { amount }), spoken: t('spokenDown', { amount }) }
    : { tone: 'up', text: t('wentUp', { amount }), spoken: t('spokenUp', { amount }) };
}

/** How a saved flight reads in the traveller's language; `label` is all of it, read aloud. */
export function useSavedTexts(flight: SavedFlight) {
  const { t } = useTranslation('saved');
  const texts = useFlightTexts();
  const standing = useStanding(flight);
  const { offer } = flight;
  const { flightNumber, departure } = endsOf(offer).first;
  const trip = {
    route: texts.route(offer),
    trip: texts.tripOf(offer),
    departure: t('departure', { flight: flightNumber, time: texts.clockTime(departure.at) }),
  };
  /** A sold-out flight has none. */
  const price = standing.tone === 'soldOut' ? undefined : texts.price(offer.price);
  const label = [...Object.values(trip), price, standing.spoken]
    .filter((text) => text !== undefined)
    .join(', ');
  return { ...trip, price, standing, label };
}
