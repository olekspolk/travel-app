# Travel app

Mobile app for iPhone with iOS 26 and its native UI (`docs/adr/0005-native-ui-on-ios-26.md`): Expo SDK 58, Expo Router, React Native 0.88, React 19 with the React Compiler, TypeScript in strict mode, Redux Toolkit with RTK Query, live updates over a WebSocket. Tests: Jest, React Native Testing Library, MSW. No Android, iPad or web target.

## Expo has changed: do not trust your training data

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native API, read the SDK 58 docs: https://docs.expo.dev/versions/v58.0.0/. For anything else start from https://docs.expo.dev/llms.txt and follow its links; append `.md` to any docs URL to get Markdown.

- Add packages with `npx expo install <package>` (append `-- --save-dev` for tooling), never plain `npm install <package>`: it picks versions that match the SDK.
- `ios/` is generated (Continuous Native Generation) and git-ignored. Configure native behaviour in `app.json` and config plugins.
- A library with native code needs a development build (`npx expo run:ios`); Expo Go has only its bundled modules. Prefer Expo modules over third-party ones.

## Where code goes

- `src/app/`: routes only (Expo Router). A route file reads params and renders a screen from a feature. No logic and no tests here: every file in this folder becomes a route.
- `src/features/<feature>/`: everything one feature needs (screens, components, hooks, domain logic, API calls). Its public interface is `index.ts`; the rest of the app imports only `@/features/<feature>`. Lint enforces this.
- `src/shared/`: code that two or more features use. Move code here when the second feature needs it, not before.
- `src/store/`: the Redux store, the one RTK Query `api`, `streamUpdates`, the live connection's status and the traveller's preferences (`docs/adr/0007-preferences-in-user-defaults.md`). `src/realtime/`: the shared WebSocket connection. `src/i18n/`: translations, one namespace per feature (`docs/adr/0006-translations-with-i18next.md`). `src/notifications/`: the phone's notifications and what a tap on one opens (`docs/adr/0008-notifications-from-the-phone.md`). `src/config.ts`: `EXPO_PUBLIC_*` settings from `.env`.
- Tests sit next to the code they test: `fare.ts` → `fare.test.ts`. What tests share sits in `test/`: a feature's own in `src/features/<feature>/test/`, everyone's in `src/test/`. Route-level tests use `renderRouter`, as in `src/routes.test.tsx`.
- Specs: `docs/specs/<feature>.md` (start from `docs/specs/_template.md`). Decisions: `docs/adr/`. Domain terms: `GLOSSARY.md`. There is no issue tracker.
- `contract/` holds the API contract: Zod schemas shared by the app and `server/` (`docs/adr/0004-shared-api-contract.md`). There is no form library yet. Propose one, with an ADR, before the first feature that needs it.

## Data

Decisions: `docs/adr/0001-redux-toolkit-and-rtk-query.md`, `docs/adr/0002-realtime-over-websocket.md`.

- Server data lives in the RTK Query cache. A feature adds its endpoints to the one `api` from `@/store` with `api.injectEndpoints()` in its own folder, and its tag types with `api.enhanceEndpoints({ addTagTypes })`. Never call `fetch`, create another API, or copy server data into a slice or `useState`.
- Client state that several screens share goes in a feature slice (`createSlice`), registered in `combineSlices` in `src/store/store.ts`. State that one screen needs stays in that component. Read and dispatch with `useAppSelector` and `useAppDispatch` from `@/store`.
- Untrusted data (responses, socket messages, storage, deep-link params) is checked with type guards at the edge, once: each endpoint checks its response in `transformResponse` (an invalid response becomes the query's error). Lint rejects `any` flowing inward.
- Live updates: the server pushes messages on channels over one WebSocket. A query stays live by calling `streamUpdates(lifecycle, { channel, apply })` from its `onCacheEntryAdded`; `apply` checks `data` with a type guard and ignores what doesn't fit. Features don't open sockets. Example: `src/store/stream-updates.test.ts`.
- A socket message never overwrites newer data: when order matters, compare a version or timestamp in `apply`. Messages sent while the connection was down are lost; a feature whose spec can't lose them refetches after a reconnect.

Lint blocks `fetch`, `WebSocket`, `createApi`, the untyped `useSelector`/`useDispatch` and imports of `@/realtime` outside `src/store`.

## Domain invariants

- Money is an integer amount in minor units plus a currency code. No floating-point arithmetic on prices; `0` is a valid price.
- A response for outdated input never overwrites a newer one: abort the old request or ignore its result.
- Hold, book and pay can't be submitted twice: disable the action while it is pending, and send an idempotency key when the API accepts one.
- Dates and times travel as ISO 8601 strings with an offset and are shown in the local time of the place (airport, hotel). Never parse an offset-less string with `new Date()`.
- Tokens go only into `expo-secure-store`. No tokens, personal or payment data in logs or analytics. `EXPO_PUBLIC_*` variables are bundled into the app, so they are public.

## Errors

- Let errors propagate. Catch only where you can act on the error: recover (a retry, or a fallback the spec asks for), turn a low-level error into a domain error, or show it to the user.
- A screen that breaks shows `BrokenScreen` from `@/shared` in its own place, set for every screen in `src/app/_layout.tsx`; a route may export its own `ErrorBoundary`. What breaks around the screens lands in the `ErrorBoundary` that file exports.
- Async errors are handled where the flow starts (event handler, effect, query), which decides what the user sees.
- Expected outcomes (not found, sold out, validation failed) are values in the return type, not exceptions.
- Never catch only to log and rethrow, never swallow an error, never return `null` or a default to hide a failure.

## Code

- Build only what was asked: no extra parameters, options, fallbacks or abstractions for later.
- Don't guard against states the types rule out. Narrow with type guards, not `as`.
- When a new requirement touches a function, restructure it so it still does one thing; don't bolt on another branch.
- Derive values during render. `useEffect` only syncs with systems outside React.
- The React Compiler memoizes for you: no `useMemo`, `useCallback` or `React.memo` without a measured reason.
- Before writing a helper, look for one in the feature and in `src/shared/`.
- Lint limits on size, nesting and complexity are design feedback: restructure the code. Never silence lint or type errors with `eslint-disable`, `@ts-expect-error` or casts.
- Review standards, with examples: `CODING_STANDARDS.md`.

## Tests

- Test behaviour through a module's public interface. Mock only system boundaries: network, time, storage, native modules.
- Take expected values from the spec or a worked example; never recompute them the way the code does.
- Fake the network with MSW: add handlers per test with `server.use(http.get(...))` from `@/test/server`; a request without a handler fails. Fake the socket server with `fakeSocketServer()` from `@/test/fake-socket-server`.
- Render screens inside `StoreProvider` (route tests get it from the root layout). A test that creates a store uses `createTestStore()` from `@/test/store`, which tears it down; one that creates a `Socket` directly tears it down at the end, as in `src/realtime/socket.test.ts`.
- Don't edit or weaken a test to make it pass unless asked. If a test looks wrong, say so.

## Commits

- Conventional Commits: `type: summary`, or `type(scope): summary` with the feature as scope (`feat(trips): show the fare breakdown`). Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `build`, `ci`, `chore`.
- Summary: imperative, lowercase, no final period, at most 72 characters.
- Body: after a blank line, a few short lines with what the diff doesn't show (why, behaviour changes, what is left). No essays, no file lists.
- One logical change per commit, and `npm run check` passes before it.

## Done means

`npm run check` passes (types, lint, formatting, unused code via knip, tests), and the change does only what the spec or request asked for.
