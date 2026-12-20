import { createInstance, type i18n as I18n } from 'i18next';
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { I18nextProvider, initReactI18next, useTranslation } from 'react-i18next';

import { selectPreferences, useAppSelector, type Language } from '@/store';

/** A feature's strings: French has every key English has. */
export type Strings<Keys extends string> = Record<Language, Record<Keys, string>>;

function createTranslations(namespaces: Record<string, Strings<string>>, first: Language): I18n {
  const translations = createInstance();
  const inLanguage = (language: Language) =>
    Object.fromEntries(
      Object.entries(namespaces).map(([name, strings]) => [name, strings[language]]),
    );
  const resources = { en: inLanguage('en'), fr: inLanguage('fr') };
  void translations.use(initReactI18next).init({
    lng: first,
    fallbackLng: 'en',
    resources,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return translations;
}

/** Gives the app its translations in the language of its settings, one namespace per feature. Each mount starts afresh, as tests need. */
export function TranslationProvider({
  namespaces,
  children,
}: {
  namespaces: Record<string, Strings<string>>;
  children: ReactNode;
}) {
  const { language } = useAppSelector(selectPreferences);
  const [translations] = useState(() => createTranslations(namespaces, language));
  useLayoutEffect(() => {
    if (translations.language !== language) void translations.changeLanguage(language);
  }, [translations, language]);
  return <I18nextProvider i18n={translations}>{children}</I18nextProvider>;
}

/** The locale prices, dates and times are formatted in: the language, in Canada. */
export type Locale = 'en-CA' | 'fr-CA';

export function useLocale(): Locale {
  const { i18n } = useTranslation();
  return i18n.language === 'fr' ? 'fr-CA' : 'en-CA';
}
