import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', '.local/**', '.npm-cache/**'] },
  ...tseslint.configs.recommended,
];
