import type { Strings } from '@/i18n';

const en = {
  route: '{{from}} → {{to}}',
  trip: '{{date}} · {{adults}} · {{cabin}}',
  adults_one: '{{count}} adult',
  adults_other: '{{count}} adults',
  economy: 'Economy',
  'premium-economy': 'Premium Economy',
  business: 'Business',
  duration: '{{hours}}h {{minutes}}m',
  laterDay: '{{time}} +{{days}}',
  seatsLeft_one: '{{count}} seat left',
  seatsLeft_other: '{{count}} seats left',
  manySeats: '9+ seats',
  soldOut: 'Sold out',
  tryAgain: 'Try again',
  broken: 'Something went wrong',
  noSuchPage: "This page doesn't exist",
  goToSearch: 'Go to Search',
};

export const sharedStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    route: '{{from}} → {{to}}',
    trip: '{{date}} · {{adults}} · {{cabin}}',
    adults_one: '{{count}} adulte',
    adults_other: '{{count}} adultes',
    economy: 'Économie',
    'premium-economy': 'Économie Premium',
    business: 'Affaires',
    duration: '{{hours}} h {{paddedMinutes}}',
    laterDay: '{{time}} +{{days}}',
    seatsLeft_one: '{{count}} place restante',
    seatsLeft_other: '{{count}} places restantes',
    manySeats: '9+ places',
    soldOut: 'Complet',
    tryAgain: 'Réessayer',
    broken: 'Une erreur est survenue',
    noSuchPage: 'Cette page n’existe pas',
    goToSearch: 'Aller à la recherche',
  },
};
