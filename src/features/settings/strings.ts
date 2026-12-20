import type { Strings } from '@/i18n';

const en = {
  title: 'Settings',
  appearance: 'Appearance',
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export const settingsStrings: Strings<keyof typeof en> = {
  en,
  fr: {
    title: 'Réglages',
    appearance: 'Apparence',
    system: 'Système',
    light: 'Clair',
    dark: 'Sombre',
  },
};
