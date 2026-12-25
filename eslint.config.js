// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // React Compiler may read `x!.y` during render even when it sits in an event handler, which crashes while x is null.
    files: ['src/**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', { selector: 'MemberExpression > TSNonNullExpression.object', message: 'React Compiler can hoist x!.y into render. Pass the value in, or split out a component.' }] },
  },
  {
    ignores: ['dist/*', '.expo/*'],
  },
]);
