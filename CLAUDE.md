@AGENTS.md

## Claude Code in this repo

Hooks in `.claude/settings.json` lint every file you edit and run `npm run check` before you stop. Their messages say what to fix.

Each feature gets its own branch off `main`.

Small changes and bug fixes: a failing test that shows the problem, then the fix, then `npm run check`. For a hard bug, use the `diagnosing-bugs` skill.

Features:

1. Spec in `docs/specs/<feature>.md`, with concrete examples. If it is fuzzy, sharpen it with the user using the `grilling` skill; record settled terms in `GLOSSARY.md` and decisions in `docs/adr/` with the `domain-modeling` skill.
2. Plan before code: the modules, their interfaces (`codebase-design` skill) and the seams to test. Get the user's OK.
3. Build test-first with the `tdd` skill, one vertical slice at a time.
4. Clean up with `/simplify`, then review in a fresh context: `/mp-code-review main` (standards and spec) and `/code-review` (bugs).

Only the user can start these; suggest one when it fits: `/grill-me`, `/grill-with-docs` (grilling plus glossary and ADRs), `/retro` (after a session where the user had to correct you), `/improve-codebase-architecture` (once the code has some history).
