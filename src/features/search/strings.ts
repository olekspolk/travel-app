import type { Strings } from '@/i18n';

const en = {
  loadingFlights: 'Loading flights',
  searchSummary: '{{date}} · {{adults}} · {{cabin}}',
  adults_one: '{{count}} adult',
  adults_other: '{{count}} adults',
  economy: 'Economy',
  'premium-economy': 'Premium Economy',
  business: 'Business',
  duration: '{{hours}}h {{minutes}}m',
  nonstop: 'Nonstop',
  stops_one: '{{count}} stop · {{airports}}',
  stops_other: '{{count}} stops · {{airports}}',
  seatsLeft_one: '{{count}} seat left',
  seatsLeft_other: '{{count}} seats left',
  manySeats: '9+ seats',
  soldOut: 'Sold out',
  laterDay: '{{time}} +{{days}}',
  offerLabel:
    '{{flight}}, {{airline}}, {{departure}} to {{arrival}}, {{duration}}, {{stops}}, {{seats}}, {{price}}',
  noFlights: 'No flights on this date',
  loadFailed: "Couldn't load flights",
  tryAgain: 'Try again',
  incompleteLink: "This search link isn't complete",
};

export const searchStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    loadingFlights: 'Chargement des vols',
    searchSummary: '{{date}} · {{adults}} · {{cabin}}',
    adults_one: '{{count}} adulte',
    adults_other: '{{count}} adultes',
    economy: 'Économie',
    'premium-economy': 'Économie Premium',
    business: 'Affaires',
    duration: '{{hours}} h {{paddedMinutes}}',
    nonstop: 'Direct',
    stops_one: '{{count}} escale · {{airports}}',
    stops_other: '{{count}} escales · {{airports}}',
    seatsLeft_one: '{{count}} place restante',
    seatsLeft_other: '{{count}} places restantes',
    manySeats: '9+ places',
    soldOut: 'Complet',
    laterDay: '{{time}} +{{days}}',
    offerLabel:
      '{{flight}}, {{airline}}, {{departure}} à {{arrival}}, {{duration}}, {{stops}}, {{seats}}, {{price}}',
    noFlights: 'Aucun vol à cette date',
    loadFailed: 'Impossible de charger les vols',
    tryAgain: 'Réessayer',
    incompleteLink: 'Ce lien de recherche est incomplet',
  },
};
