import { getLocales } from 'expo-localization';
import { createInstance, type i18n as I18n } from 'i18next';
import { useState, type ReactNode } from 'react';
import { I18nextProvider, initReactI18next, useTranslation } from 'react-i18next';

/** The languages the app speaks (docs/adr/0006-translations-with-i18next.md). */
type Language = 'en' | 'fr';

/** A feature's strings: French has every key English has. */
export type Strings<Keys extends string> = { en: Record<Keys, string>; fr: Record<Keys, string> };

/** French when it is the device's first language, English otherwise. */
function deviceLanguage(): Language {
  return getLocales().at(0)?.languageCode === 'fr' ? 'fr' : 'en';
}

function createTranslations(namespaces: Record<string, Strings<string>>): I18n {
  const translations = createInstance();
  const inLanguage = (language: Language) =>
    Object.fromEntries(
      Object.entries(namespaces).map(([name, strings]) => [name, strings[language]]),
    );
  const resources = { en: inLanguage('en'), fr: inLanguage('fr') };
  void translations.use(initReactI18next).init({
    lng: deviceLanguage(),
    fallbackLng: 'en',
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return translations;
}

/** Gives the app its translations, one namespace per feature. Each mount starts afresh, as tests need. */
export function TranslationProvider({
  namespaces,
  children,
}: {
  namespaces: Record<string, Strings<string>>;
  children: ReactNode;
}) {
  const [translations] = useState(() => createTranslations(namespaces));
  return <I18nextProvider i18n={translations}>{children}</I18nextProvider>;
}

/** The locale prices, dates and times are formatted in: the language, in Canada. */
export type Locale = 'en-CA' | 'fr-CA';

export function useLocale(): Locale {
  const { i18n } = useTranslation();
  return i18n.language === 'fr' ? 'fr-CA' : 'en-CA';
}
