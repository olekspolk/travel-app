# 6. Translations with i18next

Status: accepted, 2026-12-20

## Context

The app speaks English and French, the two official languages of Canada, where its fares are sold. Search is the first feature with text, prices and times to show, so the way strings and formats are translated has to be settled before it. A choice of language in settings comes later; until then the device decides.

## Decision

- Strings go through i18next and react-i18next: `useTranslation('<feature>')` and `t('key')`. Each feature keeps its English and French strings in its own folder and registers them as a namespace with `src/i18n/`. Flights, prices and seats read the same on every screen, so their strings and formats live in `src/shared/`, behind `useFlightTexts()`.
- The language is French when the device's first language (`getLocales()` from `expo-localization`) is French, and English otherwise, until the traveller picks one in the settings (docs/adr/0007-preferences-in-user-defaults.md).
- Prices and dates are formatted with `Intl` in the language's Canadian locale, `en-CA` or `fr-CA`. Clock times ("8:00 a.m.", "8 h 00") are built by hand, because Hermes on iOS prints them in the system's own pattern ("8:00 AM"). A flight's local time is read from its ISO 8601 string, which carries the airport's offset, so no time-zone database is needed on the device. A SwiftUI control that formats a date itself gets the same locale through its `environment` modifier; otherwise it follows the app's bundle, which is English.
- The search form needs no form library: every field is a choice from a list, a picker or a stepper, with nothing typed to validate. The first form with typed input gets one, with its own ADR.

## Considered options

- `expo-localization` with a plain object of strings per language: no plurals or interpolation, which "4 seats left" needs.
- FormatJS (`react-intl`): ICU messages and formatting in one, but heavier, and its formatting needs `Intl` polyfills on Hermes.

## Consequences

- Every string a traveller sees has a key in both languages, and tests can render in French by faking `expo-localization`.
- Adding a language means adding a resource file per feature and a locale to `src/i18n/`.
