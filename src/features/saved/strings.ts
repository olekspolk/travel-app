import type { Strings } from '@/i18n';

const en = {
  title: 'Saved',
  loading: 'Loading saved flights',
  loadFailed: "Couldn't load your saved flights",
  tryAgain: 'Try again',
  none: 'No saved flights yet',
  howToSave: 'Tap the heart on a flight to follow its price',
  departure: '{{flight}} · {{time}}',
  wentDown: '↓ {{amount}} since saved',
  wentUp: '↑ {{amount}} since saved',
  same: 'Same as saved',
  soldOut: 'Sold out',
};

export const savedStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    title: 'Enregistrés',
    loading: 'Chargement des vols enregistrés',
    loadFailed: 'Impossible de charger vos vols enregistrés',
    tryAgain: 'Réessayer',
    none: 'Aucun vol enregistré',
    howToSave: 'Touchez le cœur d’un vol pour suivre son prix',
    departure: '{{flight}} · {{time}}',
    wentDown: '↓ {{amount}} depuis l’enregistrement',
    wentUp: '↑ {{amount}} depuis l’enregistrement',
    same: 'Prix inchangé',
    soldOut: 'Complet',
  },
};
