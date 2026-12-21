// https://docs.expo.dev/guides/using-eslint/
const { defineConfig, globalIgnores } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');
const sonarjs = require('eslint-plugin-sonarjs');

// Size and complexity limits keep functions small and flat.
// Fix a violation by restructuring the code. Exceptions are reviewed overrides in this file:
// inline eslint-disable comments are switched off (noInlineConfig).
const sizeAndComplexity = {
  'sonarjs/cognitive-complexity': ['error', 10],
  'max-depth': ['error', 3],
  'max-params': ['error', 3],
  'max-nested-callbacks': ['error', 3],
  'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
  'max-lines': ['error', { max: 250, skipBlankLines: true, skipComments: true }],
};

const flowAndErrors = {
  'no-else-return': ['error', { allowElseIf: false }],
  'no-nested-ternary': 'error',
  'no-useless-catch': 'error',
  'no-empty': 'error',
  // No console at all: logging inside a catch is how errors get swallowed.
  // When error reporting is needed, add one reporting module in src/shared with an override here.
  'no-console': 'error',
  'sonarjs/no-collapsible-if': 'error',
  'sonarjs/no-identical-functions': 'error',
  'sonarjs/no-redundant-jump': 'error',
  'sonarjs/prefer-immediate-return': 'error',
  // `{count && <Text />}` renders a bare 0 or '' and crashes React Native.
  'react/jsx-no-leaked-render': ['error', { validStrategies: ['ternary', 'coerce'] }],
  'no-restricted-syntax': [
    'error',
    {
      selector:
        'CallExpression[callee.name=/^(useMemo|useCallback|memo)$/], CallExpression[callee.property.name=/^(useMemo|useCallback|memo)$/]',
      message:
        'The React Compiler memoizes. Remove it, or record the measurement in an ADR and add an override.',
    },
  ],
};

// Each module is used through its index.ts. Server data goes through the one RTK Query API
// and live data through streamUpdates(), both in src/store, so no feature talks to the
// network directly.
const boundaryPatterns = [
  {
    group: [
      '@/features/*/*',
      '@/store/*',
      '@/realtime/*',
      '@/shared/*',
      '@/i18n/*',
      '@/notifications/*',
    ],
    message: 'Import a module only through its index: @/features/<name>, @/store, @/shared.',
  },
  {
    group: ['@/app', '@/app/*'],
    message: 'src/app holds routes only; nothing imports from it.',
  },
  {
    group: ['../../*'],
    message: 'Use the @/ alias for imports that leave the current folder.',
  },
];
const dataLayerPaths = [
  {
    name: 'react-redux',
    importNames: ['useDispatch', 'useSelector', 'useStore'],
    message: 'Use the typed useAppDispatch and useAppSelector from @/store.',
  },
  ...['@reduxjs/toolkit/query', '@reduxjs/toolkit/query/react'].map((name) => ({
    name,
    importNames: ['createApi'],
    message: 'The app has one API: add endpoints with api.injectEndpoints() from @/store.',
  })),
];
const realtimePattern = {
  group: ['@/realtime'],
  message: 'Live data reaches features through streamUpdates() from @/store.',
};
const restrictedImports = (paths, patterns) => ['error', { paths, patterns }];

const fetchMessage =
  'Server data goes through RTK Query: add an endpoint with api.injectEndpoints().';
const networkGlobals = [
  { name: 'fetch', message: fetchMessage },
  { name: 'XMLHttpRequest', message: fetchMessage },
];
const socketGlobal = {
  name: 'WebSocket',
  message: 'Live data goes through streamUpdates() from @/store, over the one shared socket.',
};

const moduleBoundaries = {
  'no-restricted-imports': restrictedImports(dataLayerPaths, [
    ...boundaryPatterns,
    realtimePattern,
  ]),
  'no-restricted-globals': ['error', ...networkGlobals, socketGlobal],
};

// Type-aware rules: they catch what agents get wrong most often
// (floating promises, untyped data leaking in, impossible-case checks, casts instead of narrowing).
const typeAware = {
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/no-misused-promises': 'error',
  '@typescript-eslint/require-await': 'error',
  '@typescript-eslint/return-await': ['error', 'in-try-catch'],
  '@typescript-eslint/only-throw-error': 'error',
  '@typescript-eslint/no-unsafe-assignment': 'error',
  '@typescript-eslint/no-unsafe-argument': 'error',
  '@typescript-eslint/no-unsafe-call': 'error',
  '@typescript-eslint/no-unsafe-member-access': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/no-unnecessary-condition': 'error',
  '@typescript-eslint/no-unnecessary-type-assertion': 'error',
  // A price or count of 0 is a real value: compare explicitly instead of testing truthiness.
  '@typescript-eslint/strict-boolean-expressions': [
    'error',
    {
      allowString: true,
      allowNumber: false,
      allowNullableObject: true,
      allowNullableBoolean: true,
      allowNullableString: true,
    },
  ],
  '@typescript-eslint/switch-exhaustiveness-check': 'error',
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
  ],
  '@typescript-eslint/no-unused-vars': 'error',
  // TypeScript already reports unresolved imports; this rule would also block a test written
  // before the module it imports (the TDD red step).
  'import/no-unresolved': 'off',
};

module.exports = defineConfig([
  globalIgnores(['dist/', 'coverage/', '.expo/', 'ios/', 'android/', '.claude/skills/']),
  expoConfig,
  {
    plugins: { sonarjs },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: { ...sizeAndComplexity, ...flowAndErrors, ...moduleBoundaries },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    rules: typeAware,
  },
  {
    // JSX is long by nature; nesting and cognitive complexity still apply.
    files: ['**/*.tsx'],
    rules: {
      'max-lines-per-function': ['error', { max: 100, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // The data layer itself: the one place that creates the API and wires the store.
    files: ['src/store/**'],
    rules: { 'no-restricted-imports': restrictedImports([], boundaryPatterns) },
  },
  {
    // The one place that opens a WebSocket.
    files: ['src/realtime/socket.ts'],
    rules: { 'no-restricted-globals': ['error', ...networkGlobals] },
  },
  {
    // Node scripts: tool configs and Claude Code hooks.
    files: ['*.config.js', '.claude/hooks/*.mjs'],
    languageOptions: { globals: { __dirname: 'readonly', process: 'readonly' } },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      // A test written before its module (the TDD red step) imports something that doesn't
      // exist yet; TypeScript reports that, so these rules would only block the red step.
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      'max-lines': 'off',
      'max-lines-per-function': 'off',
      'max-nested-callbacks': 'off',
    },
  },
  {
    // The mock API and the API contract run outside the app, so the app's data-layer
    // boundaries (one RTK Query API, one shared socket, feature indexes) don't apply.
    files: ['server/**', 'contract/**'],
    rules: { 'no-restricted-imports': 'off', 'no-restricted-globals': 'off' },
  },
  prettierConfig,
]);
