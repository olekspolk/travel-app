// PostToolUse hook for Edit|Write: formats the edited file, then lints it.
// Lint errors go back to Claude (exit code 2) so it fixes them while the change is fresh.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const bin = (name) => path.join(projectDir, 'node_modules', '.bin', name);
const LINTED = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const SKIPPED = ['node_modules/', '.claude/skills/'];

const stdin = readFileSync(0, 'utf8');
const file = stdin.trim() === '' ? undefined : JSON.parse(stdin).tool_input?.file_path;
const relative = file ? path.relative(projectDir, file) : '';
const insideProject = relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);

if (!insideProject || !existsSync(file) || SKIPPED.some((dir) => relative.startsWith(dir))) {
  process.exit(0);
}

const run = (command, args) => spawnSync(command, args, { cwd: projectDir, encoding: 'utf8' });

run(bin('prettier'), ['--write', '--ignore-unknown', '--log-level', 'silent', file]);

if (!LINTED.has(path.extname(file))) process.exit(0);

const lint = run(bin('eslint'), ['--max-warnings', '0', '--no-warn-ignored', file]);
if (lint.status !== 0) {
  process.stderr.write(
    `ESLint found problems in ${relative}. Fix the code itself; inline eslint-disable comments are switched off.\n` +
      lint.stdout +
      lint.stderr,
  );
  process.exit(2);
}
