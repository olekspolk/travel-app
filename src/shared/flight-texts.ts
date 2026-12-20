import type { Cabin, Offer, Price } from '@contrail/contract';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/i18n';

import { dateOf, endsOf, priceChangeOf } from './offer';
import { daysLater, formatClockTime, formatDate, formatDeviceTime, formatPrice } from './format';

/** Seats left at or below this many are few: screens highlight them. */
const FEW_SEATS = 5;
/** Above this many, seats read "9+ seats". */
const MANY_SEATS = 9;

/** How flights, prices and times read in the traveller's language, the same on every screen. */
export function useFlightTexts() {
  const { t } = useTranslation('shared');
  const locale = useLocale();
  const clockTime = (isoWithOffset: string) => formatClockTime(isoWithOffset, locale);
  const price = (amount: Price) => formatPrice(amount, locale);
  const trip = ({ date, adults, cabin }: { date: string; adults: number; cabin: Cabin }) =>
    t('trip', {
      date: formatDate(date, locale),
      adults: t('adults', { count: adults }),
      cabin: t(cabin),
    });
  return {
    /** "$389" */
    price,
    /** "$12", down or up since the offer had that price; undefined while it is the same. */
    priceChange(offer: Offer, since: Price): { down: boolean; amount: string } | undefined {
      const change = priceChangeOf(offer, since);
      if (change === 0) return undefined;
      const { currency } = offer.price;
      return { down: change < 0, amount: price({ amount: Math.abs(change), currency }) };
    },
    /** "8:00 a.m.", on the clock of the place whose offset the time carries. */
    clockTime,
    /** "2:32 p.m.", on this device's clock, of milliseconds since the epoch. */
    deviceTime: (instant: number) => formatDeviceTime(instant, locale),
    /** "10:25 a.m.", or "12:20 a.m. +1" for a flight that lands the next day. */
    arrivalTime(departure: string, arrival: string): string {
      const time = clockTime(arrival);
      const days = daysLater(departure, arrival);
      return days > 0 ? t('laterDay', { time, days }) : time;
    },
    /** "5h 25m" */
    duration(totalMinutes: number): string {
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return t('duration', { hours, minutes, paddedMinutes: String(minutes).padStart(2, '0') });
    },
    /** "Fri, Jan 15 · 1 adult · Economy" */
    trip,
    tripOf: (offer: Offer) =>
      trip({ date: dateOf(offer), adults: offer.adults, cabin: offer.cabin }),
    /** "Toronto → Vancouver" */
    route(offer: Offer): string {
      const { first, last } = endsOf(offer);
      return t('route', { from: first.fromCity, to: last.toCity });
    },
    adults: (count: number) => t('adults', { count }),
    cabin: (cabin: Cabin) => t(cabin),
    /** "4 seats left", few enough to highlight. */
    seats: ({ seatsLeft, status }: Offer) => ({
      text: seatsLeft > MANY_SEATS ? t('manySeats') : t('seatsLeft', { count: seatsLeft }),
      few: status === 'available' && seatsLeft <= FEW_SEATS,
    }),
  };
}
