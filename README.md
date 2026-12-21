# Travel app

A demo iPhone app for one-way flights in Canada. Fares move while you look at them, so prices stay live on every screen, and a fare can be held for 20 minutes at the price you saw.

Expo SDK 58, React Native 0.88 and React 19 with the React Compiler, TypeScript in strict mode, Redux Toolkit with RTK Query, and the native UI of iOS 26. The API is a mock on NestJS, in this repository.

## What it does

- **Search**: airports as you type, then offers whose prices and seats update in place, ordered by best, cheapest or fastest. Each shows how far its price moved since it loaded.
- **Offer and hold**: the flight's segments and three fares. A hold fixes the price, with a countdown that is right even if the phone's clock is wrong.
- **Saved flights**: a heart that answers at once and goes back if the request fails, the price change since saving, and Undo after a removal.
- **Settings**: light or dark appearance, English or French, CAD or USD, haptics and notifications: a hold about to end, or a saved flight that got cheaper.

Booking and payment are left out, and so are Android and iPad.

## Running it

You need a Mac with Xcode and a simulator with iOS 26 or later, and Node 24.24 or a later 24 (see `.nvmrc`): older ones have outdated winter time zones for western Canada.

```bash
npm install
npm run server
```

In another terminal, build the app and open it in the simulator. The first build takes a few minutes, later ones are quicker. The app has native code of its own, so it doesn't run in Expo Go.

```bash
npm run ios
```

`docker compose up mock-api` starts the mock API without Node. Either way it serves REST and the socket on port 3000, with 600 ms of latency. It keeps everything in memory: a restart starts afresh.

The app finds it through `.env` (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`). To use other addresses, put them in `.env.local`, which git ignores: a real iPhone needs your computer's address in place of `localhost`.

### Worth trying

- Search Toronto to Vancouver and wait: every 5 to 15 seconds the market moves a few fares or takes seats.
- Stop the server while offers are open, then start it again: "Live" turns to "Reconnecting…", and the offers load again.
- Make a third of the requests fail with `MOCK_ERROR_RATE=0.3 npm run server`, then save flights and hold fares. Trying a failed hold again never makes a second one.
- Switch the currency with a fare on hold: the hold keeps its own.

## How it is built

```
contract/          Zod schemas of the API, shared by the app and the server
server/            the mock API: thin controllers and a socket hub around one module, the market
src/app/           routes only
src/features/      search, offer, saved, settings: each with its screens, logic and endpoints
src/store/         the Redux store, the one RTK Query api, streamUpdates, the traveller's choices
src/realtime/      the one WebSocket connection
src/notifications/ the phone's notifications and what a tap on one opens
src/i18n/          translations
src/shared/        what two or more features use
```

- A feature is used only through its `index.ts`. Lint enforces that, and limits on size and complexity.
- Server data lives only in the RTK Query cache. The socket writes into that same cache, so a screen reads one query and is live. Every offer has a version, so an older update never replaces a newer one.
- Every response and socket message is checked against the shared contract as it arrives.
- Saving is optimistic; holding is not. The app never shows a hold the API hasn't confirmed, and sends an idempotency key with it.
- Money is an integer in minor units with its currency.

A good place to start reading: `src/store/stream-updates.ts`, then `src/features/offer/hold-api.ts` and `src/features/saved/api.ts`. `server/src/market/market.ts` is the server's side of the same story.

Each feature has a spec in `docs/specs/`, written before its code. `GLOSSARY.md` holds the terms, `docs/adr/` the decisions:

1. [Redux Toolkit and RTK Query](docs/adr/0001-redux-toolkit-and-rtk-query.md)
2. [Live updates over one WebSocket](docs/adr/0002-realtime-over-websocket.md)
3. [Mock API on NestJS](docs/adr/0003-mock-api-on-nestjs.md)
4. [One API contract, written with Zod](docs/adr/0004-shared-api-contract.md)
5. [Native UI on iOS 26](docs/adr/0005-native-ui-on-ios-26.md)
6. [Translations with i18next](docs/adr/0006-translations-with-i18next.md)
7. [The traveller's choices in UserDefaults](docs/adr/0007-preferences-in-user-defaults.md)
8. [Notifications from the phone](docs/adr/0008-notifications-from-the-phone.md)

## Tests

Tests go through what a user of the code sees: whole screens rendered by the router, with MSW as the network and a fake socket server, and the real mock API over HTTP and its socket. `npm run check` runs everything.

| Script              | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `npm run check`     | All of the below, without changing files                   |
| `npm run typecheck` | TypeScript, for the app and the server                     |
| `npm run lint`      | ESLint, with size, complexity and module-boundary rules    |
| `npm run format`    | Prettier, in place; `npm run format:check` only looks      |
| `npm run unused`    | Unused files, exports and dependencies (knip)              |
| `npm test`          | Jest with React Native Testing Library, for app and server |

## Working on it

`AGENTS.md` has the structure, the data rules and the code rules, `CODING_STANDARDS.md` the review standards with examples.

`AGENTS.md` is read by any coding agent; `CLAUDE.md` imports it and adds the Claude Code workflow. Claude Code hooks in `.claude/settings.json` lint each edited file and run `npm run check` before the agent finishes. Skills in `.claude/skills/` are copied from [mattpocock/skills](https://github.com/mattpocock/skills) and pinned in `skills-lock.json`. `tdd` and `mp-code-review` carry small local edits (no issue tracker, renamed review skill), so re-apply them after `npx skills update`.
