# 8. Notifications come from the phone, not from a push server

Status: accepted, 2026-12-20

## Context

The settings feature brings two notifications: a hold about to end, and a saved flight that got cheaper. The demo has a mock API and no accounts, and a push server would need Apple's credentials, device tokens and somewhere to keep them.

## Decision

- The app uses `expo-notifications` for local notifications only: `enableRemoteNotifications` is off, so the build needs no push entitlement.
- Features notify through `src/notifications/`: `askToNotify()`, `notify()`, which shows a notice or sets it for later, and `takeBack()`. It keeps the package, the permission and what a tap opens in one place.
- iOS shows a hold's reminder at its time, whatever the app is doing. The app itself notices that a price fell, so it can only tell while it is open.
- The app asks for permission when the first notification is about to make sense, never at its start.

## Considered options

- Push notifications: the only way to tell of a price in time while the app is closed, at the cost above.
- Checking prices in the background (`expo-background-task`): iOS decides when, at most every 15 minutes and often much later. Too late for prices that move every few seconds.

## Consequences

- A traveller who closes the app hears of a cheaper flight only once they open it and the price falls again.
- The endpoint that releases a hold imports `src/notifications/` instead of taking it through the thunk `extra` argument (ADR 0001): the package holds no connection a store has to own.
- Tests use the fake phone in `src/test/fake-notifications.ts`, which stands in for the package.
