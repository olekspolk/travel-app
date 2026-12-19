# Travel app

Expo (SDK 58) app for iOS and Android, built with Expo Router, TypeScript, Redux Toolkit with RTK Query, and live updates over a WebSocket.

## Getting started

Node 24 (see `.nvmrc`).

```bash
npm install
npm run ios       # or: npm run android
```

The app talks to the mock API in `server/` (`docs/specs/mock-api.md`). Start it in another terminal with `npm run server`, or `docker compose up mock-api`. Both serve REST and the socket on port 3000, with 600 ms of latency.

The API and socket addresses come from `.env` (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SOCKET_URL`, both pointing at `localhost:3000`). Override them in `.env.local`, which git ignores. The Android emulator reaches your computer at `10.0.2.2`, not `localhost`.

## Scripts

| Script              | What it does                                                  |
| ------------------- | ------------------------------------------------------------- |
| `npm run check`     | Everything below except formatting writes; run before a PR    |
| `npm run typecheck` | TypeScript                                                    |
| `npm run lint`      | ESLint, including size, complexity and module-boundary rules  |
| `npm run format`    | Prettier, in place                                            |
| `npm run unused`    | Unused files, exports and dependencies (knip)                 |
| `npm test`          | Jest with React Native Testing Library; MSW fakes the network |
| `npm run server`    | The mock API with live updates, on port 3000                  |

## Project layout and conventions

See `AGENTS.md` (structure, data layer, error handling, code rules) and `CODING_STANDARDS.md` (review standards). Feature specs live in `docs/specs/`, decisions in `docs/adr/` (Redux Toolkit and RTK Query: ADR 1; WebSocket protocol: ADR 2; the mock API: ADR 3; the shared contract: ADR 4).

## Coding agents

`AGENTS.md` is read by any coding agent; `CLAUDE.md` imports it and adds the Claude Code workflow. Claude Code hooks in `.claude/settings.json` lint each edited file and run `npm run check` before the agent finishes. Skills in `.claude/skills/` are copied from [mattpocock/skills](https://github.com/mattpocock/skills) and pinned in `skills-lock.json`. `tdd` and `mp-code-review` carry small local edits (no issue tracker, renamed review skill), so re-apply them after `npx skills update`.
