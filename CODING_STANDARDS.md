# Coding standards

Read during review (`/mp-code-review`, `/code-review`). The rules in `AGENTS.md`, including the domain invariants, apply as well; this file adds judgement calls and examples. Whatever TypeScript, ESLint, Prettier or knip already checks is not repeated here.

## Modules and functions

- A module earns its place by hiding complexity behind a small interface. Deletion test: if inlining a module into its callers makes the code simpler, it was a pass-through, so inline it.
- One function does one job at one level of abstraction. A screen composes components and hooks; it does not compute fares or parse responses.
- Prefer a few deep modules to many tiny ones. Don't split a function only to get under a line limit: find the real second job and move it.
- Names use the domain terms from `GLOSSARY.md` and say what a thing is, not how it is built: `heldFare`, not `fareData` or `obj`.

## Errors

Bad: the caller can't tell "no such trip" from "network down".

```ts
async function loadTrip(id: string) {
  try {
    return await api.getTrip(id);
  } catch (error) {
    reportError(error);
    return null;
  }
}
```

Good: the expected outcome is a value, the unexpected one propagates.

```ts
type TripLookup = { kind: 'found'; trip: Trip } | { kind: 'not-found' };

async function loadTrip(id: string): Promise<TripLookup> {
  const trip = await api.getTrip(id); // network errors go to whoever started the flow
  return trip ? { kind: 'found', trip } : { kind: 'not-found' };
}
```

## State

- Model states as discriminated unions, not as optional fields and boolean flags: `{ status: 'loading' } | { status: 'ready'; trip: Trip } | { status: 'failed'; error: Error }`.
- Server data has one owner. Don't copy it into local state to edit it; keep the user's edits separately.

## React Native

- Long or unbounded lists use `FlatList`, never `.map()` inside a `ScrollView`. Rows with the system's swipe actions go in a SwiftUI `List` from `@expo/ui`.
- Styles live in `StyleSheet.create` at the bottom of the file.
- Anything pressable without visible text has `accessibilityRole` and `accessibilityLabel`.

## Tests

- One behaviour per test, named in domain words: `"a held fare expires after 20 minutes"`.
- Query the screen the way a user perceives it (role, text, label). Use `testID` only when nothing visible identifies the element.
- No snapshot tests of whole screens.
