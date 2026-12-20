# 2. Live updates over one WebSocket

Status: accepted, 2026-12-19. The protocol is ours until the backend defines one; if it differs, only `src/realtime/socket.ts` and `src/test/fake-socket-server.ts` change.

## Context

Some data changes on the server while the user looks at it: flight status, booking status, prices on hold. The app must show the change without the user refreshing.

## Decision

- Transport: the platform `WebSocket` (built into React Native), no client library. Socket.IO would need a Socket.IO server; nothing requires one.
- One connection per store, shared by every live query: `Socket` in `src/realtime/socket.ts`, created in `makeStore()` and handed to RTK Query lifecycles as `extra`.
- Protocol: JSON text frames. The client sends `{ "type": "subscribe" | "unsubscribe", "channel": "flight:BA117" }`; the server sends `{ "channel": "flight:BA117", "data": ... }`. Frames that aren't JSON or lack a channel are ignored.
- Lifecycle: the connection opens with the first subscription and closes after the last one ends. A channel is subscribed once however many listeners it has. After a drop the socket reconnects, waiting 1 s, then doubling the wait up to 30 s while attempts fail, and subscribes again to every channel.
- Queries get live data through `streamUpdates(lifecycle, { channel, apply })` in `onCacheEntryAdded`: it subscribes after the first response is cached, applies each message to the cached data with `apply`, and unsubscribes when the cache entry is removed.
- The socket reports its status: `idle`, `connecting` on the first try, `open`, and `reconnecting` once a try fails or the connection drops. The store keeps it for screens (`selectConnectionStatus`) and turns it into RTK Query's `onOffline` and `onOnline`, so a query made with `refetchOnReconnect` loads again when the connection is back.

## Consequences

- Socket data lands in the same RTK Query cache as HTTP data, so screens read one source.
- Messages sent while the connection is down, or between the first response and the subscription, are lost. A feature that can't lose them refetches after a reconnect, or the server sends a snapshot on subscribe; its spec says which.
- `apply` must not let an older message overwrite newer data when order matters (compare a version or timestamp).
- Tests fake the server with MSW's WebSocket support (`fakeSocketServer()`), so they run the real `Socket` and `streamUpdates`.
- Not set up yet: socket authentication, heartbeats, closing the connection while the app is in the background (`AppState`). Add each with the first feature that needs it.
