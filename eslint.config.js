import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import boundaries from 'eslint-plugin-boundaries'
import pluginQuery from '@tanstack/eslint-plugin-query'
import { defineConfig, globalIgnores } from 'eslint/config'

const BOOLEAN_PREFIXES = ['is', 'has', 'can', 'should', 'did', 'will']

const BOUNDARY_ELEMENTS = [
  // `src/lib/api` is the generated client, treated as shared code.
  { type: 'shared', partialMatch: false, pattern: ['src/shared', 'src/lib/api'] },
  {
    type: 'feature',
    partialMatch: false,
    pattern: 'src/features/*',
    capture: ['featureName'],
  },
  { type: 'app', partialMatch: false, pattern: 'src/app' },
]

const SAME_FEATURE = {
  type: 'feature',
  captured: { featureName: '{{ from.element.captured.featureName }}' },
}

const BARE_BOOLEAN_ARGUMENT_MESSAGE =
  'Bare true/false argument: use a named function, an enum or an options object.'
const NOT_A_SETTER = ':not([callee.name=/^set/]):not([callee.property.name=/^set/])'

export default defineConfig([
  globalIgnores(['dist', '.superpowers', 'src/lib/api/**']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
      pluginQuery.configs['flat/recommended'],
    ],
    plugins: { boundaries },
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'boundaries/elements': BOUNDARY_ELEMENTS,
      'import/resolver': { node: { extensions: ['.ts', '.tsx', '.js'] } },
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'no-empty': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'id-length': [
        'error',
        {
          min: 3,
          exceptions: ['i', 'j', 'k', '_', 'e', 'x', 'y', 'z', 'id', 'ct'],
          properties: 'never',
        },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: ['variable', 'parameter'],
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: BOOLEAN_PREFIXES,
          leadingUnderscore: 'allow',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: `CallExpression[arguments.length>=2]${NOT_A_SETTER} > Literal[raw=/^(true|false)$/]`,
          message: BARE_BOOLEAN_ARGUMENT_MESSAGE,
        },
        {
          selector: 'ExportAllDeclaration',
          message: 'No barrel files: export from the file that owns the name.',
        },
      ],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'shared' } },
              allow: { to: { element: { type: 'shared' } } },
            },
            {
              from: { element: { type: 'feature' } },
              allow: [
                { to: { element: { type: 'shared' } } },
                { to: { element: SAME_FEATURE } },
              ],
            },
            {
              from: { element: { type: 'app' } },
              allow: { to: { element: { types: ['shared', 'feature', 'app'] } } },
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'src/__tests__/**', 'src/test-setup.ts'],
    rules: { 'max-lines': 'off' },
  },
  {
    files: ['*.config.ts', '*.config.js', 'scripts/**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{js,mjs}'],
    ignores: ['public/sw.js'],
    extends: [js.configs.recommended],
  },
  {
    files: ['public/sw.js'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.serviceworker } },
  },
])
