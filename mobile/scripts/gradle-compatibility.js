const { readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const plugin = require.resolve('@react-native/gradle-plugin/package.json', {
  paths: [require.resolve('react-native/package.json')],
});
const settings = join(dirname(plugin), 'settings.gradle.kts');
const source = readFileSync(settings, 'utf8');
// React Native 0.85.3's resolver references a vendor removed in Gradle 9.
const patched = source.replace(
  'id("org.gradle.toolchains.foojay-resolver-convention").version("0.5.0")',
  'id("org.gradle.toolchains.foojay-resolver-convention").version("1.0.0")',
);
if (patched !== source) writeFileSync(settings, patched);
