// Sends JavaScript and image changes to installed apps without the store.
//   npm run ota:test -- "what changed"   to the test APK (channel "preview")
//   npm run ota:live                     the update just tested, to everyone
// Going live republishes the tested files instead of building them again.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
const stop = (message) => { console.error(message); process.exit(1); };
const run = (args) => {
  const { status } = spawnSync(process.execPath, args, { cwd, stdio: 'inherit' });
  if (status !== 0) stop('멈췄어요. 위 내용을 확인해 주세요.');
};
const eas = (...args) => run(['node_modules/eas-cli/bin/run', ...args]);

const [mode, message] = process.argv.slice(2);
if (mode === 'live') {
  eas('update:republish', '--channel', 'preview', '--destination-channel', 'production', '--platform', 'android');
} else if (mode === 'test' && message) {
  // Only committed code goes out. The switches in devFlags.js that hold solely
  // in development may differ on this PC.
  const DEV = 'constants/devFlags.js';
  const dirty = git('diff', 'HEAD', '--name-only').split('\n').filter((f) => f && f !== DEV && !f.startsWith('.claude/'));
  if (dirty.length) stop(`커밋하지 않은 파일이 있어요.\n${dirty.join('\n')}`);
  const live = (source) => source.split(/\r?\n/).filter((l) => l.startsWith('export') && !l.includes('__DEV__ &&')).join('\n');
  if (live(readFileSync(cwd + DEV, 'utf8')) !== live(git('show', `HEAD:${DEV}`))) stop(`${DEV}가 커밋한 내용과 달라요.`);
  run(['node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0']);
  run(['--test', 'tests/*.test.mjs']);
  eas('update', '--channel', 'preview', '--environment', 'production', '--platform', 'android', '--message', message, '--non-interactive');
} else {
  stop('사용법: npm run ota:test -- "바뀐 내용"  또는  npm run ota:live');
}
