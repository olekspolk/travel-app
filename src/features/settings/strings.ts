import type { Strings } from '@/i18n';

const en = {
  title: 'Settings',
  appearance: 'Appearance',
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  language: 'Language',
  // Each language in its own words.
  en: 'English',
  fr: 'Français',
};

export const settingsStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    title: 'Réglages',
    appearance: 'Apparence',
    system: 'Système',
    light: 'Clair',
    dark: 'Sombre',
    language: 'Langue',
    en: 'English',
    fr: 'Français',
  },
};
