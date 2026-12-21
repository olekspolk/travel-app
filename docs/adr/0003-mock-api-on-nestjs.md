# 3. Mock API on NestJS in server/

Status: accepted, 2026-12-20

## Context

The app needs a fare API with live prices, holds and saved flights. There is no real one for the demo. The mock must start with one command, serve REST and the WebSocket of ADR 2 on the port `.env` already names (3000), and behave the same on every start so tests and demos can rely on it.

## Decision

- The mock API lives in this repository, in `server/`, as its own npm workspace.
- It runs on NestJS with the Express adapter: one controller per resource serves REST under `/api`.
- The socket of ADR 2 is not a Nest gateway, whose adapters expect `{ event, data }` frames. A small hub on `ws` takes the upgrades to `/socket` on Nest's HTTP server.
- All behaviour sits in one module, the market, behind a small interface. Controllers and the socket hub only translate HTTP and the ADR 2 protocol into its calls. The market is one Nest provider in a module of its own, which the REST API's and the socket's modules import.
- `tsx` runs the server and emits no decorator metadata, so every injection names its token with `@Inject`.
- No database: offers are generated from the route and date, state lives in memory, and a restart starts clean.
- `npm run server` starts it; `docker compose up mock-api` runs the same in a container.
- Tests use Jest, as the app does, and call the API over HTTP on a random port.

## Considered options

- A lighter server (Fastify, Hono): less code, but the project asked for NestJS, and its modules, controllers and dependency injection are what a backend reviewer expects.
- A Nest gateway with its own message parser: keeps everything in Nest, but bends the gateway to a protocol it doesn't speak. The plain hub is shorter and is tested on its own.
- A separate repository: the app and the mock change together, and the shared contract (ADR 4) is simpler in one repository.
