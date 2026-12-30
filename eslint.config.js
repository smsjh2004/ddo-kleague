const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const diary = require('./eslint-rules');

const SCREENS = ['App.js', 'screens/**/*.js', 'components/**/*.js', 'hooks/**/*.js'];

const only = (files, name, message) => ({ files, name, message });
// Each native service has one home; every other file goes through it.
const HOMES = [
  only(['utils/storage.js', 'utils/supabaseClient.js'], '@react-native-async-storage/async-storage', 'Use storage from utils/storage: it handles JSON and read errors.'),
  only(['utils/ads.js'], 'react-native-google-mobile-ads', 'Use utils/ads: it has the web version and the ad-free check.'),
  only(['utils/crashReporting.js'], '@sentry/react-native', 'Use reportError from utils/reportError: every caught error goes through one place.'),
];
// Parts of react-native with a home of their own.
const RN_HOMES = [
  { file: 'utils/appAlert.js', importNames: ['Alert'], message: 'Use showAlert from utils/appAlert: Alert does nothing on web and ignores the theme.' },
  { file: 'components/ui/AppModal.js', importNames: ['Modal'], message: 'Use components/ui/AppModal: on iOS a second Modal on the same screen never opens.' },
];
const banned = (file) => ({
  paths: [
    ...HOMES.filter((home) => !home.files.includes(file)).map(({ name, message }) => ({ name, message })),
    { name: '@expo/vector-icons', message: "Import one set, such as '@expo/vector-icons/Ionicons': the package root bundles all 19 icon fonts (4 MB)." },
    ...RN_HOMES.filter((home) => home.file !== file).map(({ importNames, message }) => ({ name: 'react-native', importNames, message })),
  ],
});

module.exports = defineConfig([
  { ignores: ['android/**', 'ios/**', 'dist/**', 'design-*/**', 'store/**', '.claude/**', 'CLAUDE-SECURITY-*/**', 'supabase/functions/**', 'constants/legal.js', 'PreviewHarness.js', 'docs/stadium/three.js'] },
  expo,
  {
    plugins: { diary },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'diary/explained-disable': 'error',
      'no-unused-vars': ['error', { args: 'none', ignoreRestSiblings: true }],
      'no-restricted-imports': ['error', banned()],
      'import/no-duplicates': 'error',
      'import/first': 'error',
      // Old places are listed in eslint-suppressions.json; a new one fails.
      'react-hooks/exhaustive-deps': 'error',
      // For the React Compiler, which this app does not use. They flag the
      // standard Animated pattern, useRef(new Animated.Value()).current.
      'react-hooks/refs': 'off',
      'react-hooks/purity': 'off',
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  ...['utils/storage.js', 'utils/supabaseClient.js', 'utils/ads.js', 'utils/crashReporting.js', 'utils/appAlert.js'].map((file) => ({
    files: [file],
    rules: { 'no-restricted-imports': ['error', banned(file)] },
  })),
  {
    files: SCREENS,
    rules: {
      'diary/use-record-of': 'error',
      'diary/no-safe-area-view-in-modal': 'error',
      'no-console': 'error',
      'no-restricted-imports': ['error', {
        ...banned(),
        patterns: [{ group: ['**/supabaseClient'], message: 'Screens talk to the server through utils/api, which has the timeouts and the dummy-data guard.' }],
      }],
    },
  },
  {
    files: ['components/ui/AppModal.js'],
    rules: { 'no-restricted-imports': ['error', banned('components/ui/AppModal.js')] },
  },
  {
    files: ['utils/**/*.js', 'constants/**/*.js', 'components/**/*.js', 'hooks/**/*.js'],
    rules: {
      'import/no-restricted-paths': ['error', {
        zones: [
          { target: ['./utils', './constants'], from: ['./screens', './components', './hooks'], message: 'utils and constants hold plain logic. Pass the value in, or move the shared part down into utils.' },
          { target: ['./components', './hooks'], from: './screens', message: 'Components are shared by screens. Pass what it needs as a prop.' },
        ],
      }],
    },
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.mjs', '*.config.js', 'eslint-rules.js'],
    languageOptions: { globals: { __dirname: 'readonly', Buffer: 'readonly', process: 'readonly', module: 'writable', require: 'readonly' } },
  },
]);
