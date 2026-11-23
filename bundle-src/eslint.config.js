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
          // `translate()` and react-i18next's `t()` are the catalog lookups this rule
          // asks for: their keys are no literal words. The list replaces the
          // plugin's defaults, so `t` must be named here too.
          callees: { exclude: ['translate', 't'] },
          'jsx-attributes': { include: ['aria-label', 'alt', 'placeholder', 'title'] },
        },
      ],
    },
  },
];
