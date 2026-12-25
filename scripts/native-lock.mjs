// An update sent over the air only carries JavaScript and images, so it must
// never reach a build whose native code differs. Builds and updates are matched
// by runtimeVersion; native-lock.json remembers the native code each version
// stands for, and tests/ota.test.mjs fails when that code changes without a new
// version. `npm run native:bump` moves to the next version (then a store build
// is needed).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const text = (file) => readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n');
const STRINGS = 'android/app/src/main/res/values/strings.xml';
const STRING = /(<string name="expo_runtime_version">)([^<]*)(<\/string>)/;
const APP = /("runtimeVersion": ")([^"]*)(")/;

// Icons, colors and texts under res/ need a store build too, but any update runs on them.
export function nativeHash() {
  const hash = createHash('sha256');
  const files = execFileSync('git', ['ls-files', 'android', 'modules'], { cwd: root, encoding: 'utf8' }).split('\n')
    .filter((f) => f && !f.includes('/res/') && !f.endsWith('.jar') && existsSync(root + f)).sort();
  for (const f of files) hash.update(`${f}\n${text(f)}\n`);
  const { packages } = JSON.parse(text('package-lock.json'));
  const native = (p) => p === 'node_modules/react-native'
    || ['android/build.gradle', 'android/build.gradle.kts', 'expo-module.config.json'].some((f) => existsSync(`${root}${p}/${f}`));
  for (const p of Object.keys(packages).filter((k) => k && !packages[k].dev && native(k)).sort()) hash.update(`${p}@${packages[p].version}\n`);
  return hash.digest('hex');
}

export const versions = () => ({
  app: text('app.json').match(APP)?.[2],
  android: text(STRINGS).match(STRING)?.[2],
  lock: JSON.parse(text('native-lock.json')),
});

if (process.argv[2] === 'bump') {
  const { lock } = versions();
  const hash = nativeHash();
  if (lock.hash === hash) {
    console.log(`네이티브 코드가 그대로라 버전 ${lock.runtimeVersion}을 유지해요.`);
  } else {
    const next = String(Number(lock.runtimeVersion) + 1);
    for (const [file, pattern] of [['app.json', APP], [STRINGS, STRING]]) writeFileSync(root + file, text(file).replace(pattern, `$1${next}$3`));
    writeFileSync(`${root}native-lock.json`, `${JSON.stringify({ runtimeVersion: next, hash }, null, 2)}\n`);
    console.log(`버전 ${next}로 올렸어요. 스토어 빌드가 필요해요.`);
  }
}
