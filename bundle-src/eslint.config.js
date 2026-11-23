/**
 * One rule: the words JSX shows, as text or as an attribute a user reads or
 * hears, come from the catalog in `locales/`. Schema words are not JSX:
 * `test/install.test.ts` checks those.
 */
import i18next from 'eslint-plugin-i18next';
import tseslint from 'typescript-eslint';

export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': [
        'error',
        {
          mode: 'jsx-only',
          'jsx-attributes': { include: ['aria-label', 'alt', 'placeholder', 'title'] },
        },
      ],
    },
  },
];
