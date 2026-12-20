# 7. The traveller's choices live in the store and in UserDefaults

Status: accepted, 2026-12-20

## Context

The settings feature lets the traveller choose the appearance, the language, the currency and what the phone may do to get their attention. Every screen depends on some of these, they must survive a restart, and the first screen must already follow them: a flash of the wrong language or currency would look broken, and a wrong currency would send a wrong request.

## Decision

- The choices are one slice, `src/store/preferences.ts`, next to the connection's: they belong to no single feature. Screens read them with `selectPreferences` and change them with `choose()`, which also stores them.
- They are stored in iOS's UserDefaults, through `Settings` from React Native. It reads synchronously, so the slice's initial state is what was stored.
- Each choice has its own key and is checked on its own when read: a value the app doesn't know counts as not chosen.

## Considered options

- AsyncStorage: the usual choice, but it reads asynchronously. The app would need a gate that shows nothing until the choices are there.
- `expo-sqlite/kv-store`: reads synchronously, but brings a database for six values.
- `expo-secure-store`: for secrets, which these aren't.

## Consequences

- No new dependency. `Settings` exists on iOS only, as the app does (docs/adr/0005-native-ui-on-ios-26.md).
- Tests keep the values in memory for one test (`src/test/setup.ts`), and set one with `Settings.set()` to start the app with it chosen.
