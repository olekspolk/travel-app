import type { Strings } from '@/i18n';

const en = {
  title: 'Settings',
  appearance: 'Appearance',
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  region: 'Language & currency',
  regionHint:
    'Language follows your iPhone until you change it. Prices load again in the chosen currency.',
  language: 'Language',
  // Each language in its own words.
  en: 'English',
  fr: 'Français',
  currency: 'Currency',
  CAD: 'CAD ($)',
  USD: 'USD (US$)',
  feedback: 'Feedback',
  haptics: 'Haptic feedback',
  hapticsHint: 'For swapping airports, picking a fare and the answer to a hold.',
  notifications: 'Notifications',
  notificationsHint: 'Sent by this iPhone. You can turn them off in iOS Settings at any time.',
  holdReminders: 'Hold ends in 5 min',
};

export const settingsStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    title: 'Réglages',
    appearance: 'Apparence',
    system: 'Système',
    light: 'Clair',
    dark: 'Sombre',
    region: 'Langue et devise',
    regionHint:
      'La langue suit celle de votre iPhone jusqu’à ce que vous la changiez. Les prix sont rechargés dans la devise choisie.',
    language: 'Langue',
    en: 'English',
    fr: 'Français',
    currency: 'Devise',
    CAD: 'CAD ($)',
    USD: 'USD ($ US)',
    feedback: 'Retour',
    haptics: 'Retour haptique',
    hapticsHint:
      'Pour l’inversion des aéroports, le choix du tarif et la réponse à un prix à retenir.',
    notifications: 'Notifications',
    notificationsHint:
      'Envoyées par cet iPhone. Vous pouvez les désactiver à tout moment dans Réglages iOS.',
    holdReminders: 'Prix retenu encore 5 min',
  },
};
