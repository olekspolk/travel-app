# 1. Redux Toolkit and RTK Query for state and server data

Status: accepted, 2026-12-19

## Context

The app needs server data (trips, offers, bookings) cached and shared across screens, client state that several screens share, and live updates pushed by the server. The team's stack is Redux Toolkit with RTK Query.

## Decision

- One store, made by `makeStore()` in `src/store/store.ts`. `StoreProvider` (in the root layout) makes one per mount, so each test gets a fresh store, and clears its cache on unmount.
- One RTK Query `api` (`src/store/api.ts`) with `fetchBaseQuery` and the base URL from `EXPO_PUBLIC_API_URL`. Features add endpoints with `api.injectEndpoints()` and tag types with `api.enhanceEndpoints()`; nobody calls `fetch` or creates a second API.
- Feature slices for shared client state, registered with `combineSlices` in `store.ts`. Components use the typed `useAppSelector` and `useAppDispatch`.
- Responses are untrusted: each endpoint checks its response with a type guard in `transformResponse`.
- Dependencies for thunks and RTK Query lifecycle callbacks (today: the socket) are passed as the thunk `extra` argument.
- Lint enforces the boundaries (see `eslint.config.js`).

## Consequences

- Caching, deduplication, invalidation and loading states come from RTK Query; features don't write them.
- At runtime Expo's `fetch` (`expo/fetch`) performs the requests; under Jest it is Node's `fetch`, so MSW can intercept them (`jest.config.js`).
- `setupListeners` follows the live connection, not the network: when the socket comes back after a drop or a failed try, queries made with `refetchOnReconnect` load again (docs/adr/0002-realtime-over-websocket.md). Not set up yet: refetch on app focus or on the device's own network events (NetInfo), auth headers (`prepareHeaders`), persisted state. Add each with the first feature that needs it.
