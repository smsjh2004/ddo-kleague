import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { ESLint } = require('eslint');
const root = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd: root });

const rulesFor = async (file, code) => {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return result.messages.map((m) => m.ruleId);
};

test('the app\'s own rules catch what they are for, and only that', async () => {
  const cases = [
    ['screens/X.js', "import AsyncStorage from '@react-native-async-storage/async-storage';\nAsyncStorage.clear();\n", 'no-restricted-imports'],
    ['screens/X.js', "import { Alert } from 'react-native';\nAlert.alert('x');\n", 'no-restricted-imports'],
    ['screens/X.js', "import { Modal } from 'react-native';\nModal();\n", 'no-restricted-imports'],
    ['screens/X.js', "import { supabase } from '../utils/supabaseClient';\nsupabase.from('x');\n", 'no-restricted-imports'],
    ['screens/X.js', "console.log('x');\n", 'no-console'],
    ['utils/x.js', "import LoginScreen from '../screens/LoginScreen';\nLoginScreen();\n", 'import/no-restricted-paths'],
    ['screens/X.js', "import { calculateOutcome } from '../utils/achievements';\nexport const n = (logs) => logs.filter((l) => calculateOutcome(l, 'a') === '승').length;\n", 'diary/use-record-of'],
    ['screens/X.js', "import Modal from '../components/ui/AppModal';\nimport { SafeAreaView } from 'react-native-safe-area-context';\nexport const x = <Modal><SafeAreaView /></Modal>;\n", 'diary/no-safe-area-view-in-modal'],
    ['utils/x.js', '// eslint-disable-next-line no-undef\nmissing();\n', 'diary/explained-disable'],
  ];
  for (const [file, code, rule] of cases) assert.deepEqual(await rulesFor(file, code), [rule], code);
  assert.deepEqual(await rulesFor('utils/x.js', '// eslint-disable-next-line no-undef -- set by the native side\nmissing();\n'), []);
  assert.deepEqual(await rulesFor('screens/X.js', "import { storage } from '../utils/storage';\nstorage.getItem('x', null);\n"), []);
});

test('every export is used somewhere', () => {
  const walk = (dir) => readdirSync(path.join(root, dir), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.m?js$/.test(e.name) ? [`${dir}/${e.name}`] : []));
  const app = ['screens', 'components', 'hooks', 'utils', 'constants'].flatMap(walk);
  const files = [...app, 'App.js', 'index.js', ...walk('scripts'), ...walk('tests')];
  const text = new Map(files.map((f) => [f, readFileSync(path.join(root, f), 'utf8')]));
  const unused = [];
  app.forEach((file) => {
    for (const [, name] of text.get(file).matchAll(/^export (?:async )?(?:const|let|function) (\w+)/gm)) {
      const word = new RegExp(`\\b${name}\\b`);
      if (!files.some((other) => other !== file && word.test(text.get(other)))) unused.push(`${file}: ${name}`);
    }
  });
  assert.deepEqual(unused, [], 'Remove "export" if the file uses it itself, or delete it.');
});
