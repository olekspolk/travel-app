// Stop hook: when the project's files changed since the last check, `npm run check` must pass
// before Claude stops. Changes made through Bash count too. If Claude stops again without
// changing anything (an expected failure, a question for the user), it is let through.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const projectDir = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const stateFile = path.join(projectDir, '.claude/state/last-checked');

// Size and mtime of every tracked or untracked, non-ignored file. Null outside a git repo.
function fingerprint() {
  const listing = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    cwd: projectDir,
    encoding: 'utf8',
  });
  if (listing.status !== 0) return null;
  const hash = createHash('sha1');
  for (const file of listing.stdout.split('\0').filter(Boolean)) {
    const stat = statSync(path.join(projectDir, file), { throwIfNoEntry: false });
    hash.update(stat ? `${file}:${stat.size}:${stat.mtimeMs}\n` : `${file}:deleted\n`);
  }
  return hash.digest('hex');
}

function lastChecked() {
  try {
    return readFileSync(stateFile, 'utf8');
  } catch {
    return null;
  }
}

const current = fingerprint();
if (current !== null && current === lastChecked()) process.exit(0);

const check = spawnSync('sh', ['-c', 'npm run -s check 2>&1'], {
  cwd: projectDir,
  encoding: 'utf8',
});

if (current !== null) {
  mkdirSync(path.dirname(stateFile), { recursive: true });
  writeFileSync(stateFile, current);
}
if (check.status === 0) process.exit(0);

const tail = check.stdout.split('\n').slice(-80).join('\n');
process.stderr.write(
  '`npm run check` failed. Fix the cause: do not weaken tests, skip them or silence lint.\n' +
    'If the failure is expected (for example, you are stopping on a red test to ask the user), ' +
    'say so in your reply and stop without further changes.\n\n' +
    tail,
);
process.exit(2);
