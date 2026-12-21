# 4. One API contract for server and app, written with Zod

Status: accepted, 2026-12-20

## Context

The app and the mock API must agree on every request, response and socket message. AGENTS.md asks for untrusted data to be checked at the edge and for a schema library to be proposed with an ADR before the first feature that needs one. The mock API is that feature: it must check every request, and the app must check every response.

## Decision

- npm workspaces: the app stays at the root, `contract/` and `server/` are workspaces.
- `contract/` (`@travel-app/contract`) holds the API's schemas, written with Zod, and exports each schema with the type inferred from it. It is written together with the server; the app imports it as it is.
- The server parses every request with these schemas and answers a 400 when one fails. Its tests parse every response with them.
- The app parses every response and socket message with the same schemas, in `transformResponse` and in `apply`: they stay the type guards at the edge that AGENTS.md asks for.

## Considered options

- Hand-written types and type guards in `contract/`: no dependency, but each type is written twice (type and guard) and the two drift.
- Separate types in the app and the server: each side would guess at the other.

## Consequences

- Metro has to resolve the `@travel-app/contract` workspace; Expo's monorepo guide covers it.
- Zod becomes a dependency of the app bundle.
