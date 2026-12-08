const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { AndroidConfig, withAndroidManifest, withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

function writeCloudSettings(projectRoot) {
  const project = process.env.STELLARDO_SUPABASE_PROJECT;
  if (!/^[a-z0-9]{20}$/.test(project ?? '')) {
    throw new Error('Informe STELLARDO_SUPABASE_PROJECT com a referência do projeto Supabase.');
  }
  const keyPath = process.env.STELLARDO_GATEWAY_KEY_FILE
    ?? join(projectRoot, '../.stellardo-tools/cloud-build/gateway-anon');
  const key = readFileSync(keyPath, 'utf8').trim();
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) throw new Error('Chave anon inválida.');
  const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8'));
  if (claims.role !== 'anon' || claims.ref !== project) throw new Error('Informe somente a chave anon do projeto indicado.');
  const endpoint = 'https://' + project + '.supabase.co/functions/v1/stellardo';
  writeFileSync(join(projectRoot, 'cloud-settings.generated.js'),
    'export default ' + JSON.stringify({ endpoint, key }) + ';\n');
}

module.exports = function withStellardo(config) {
  config = withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:usesCleartextTraffic'] = 'false';
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = mod.modResults.contents
      .replace('minSdkVersion rootProject.ext.minSdkVersion', 'minSdkVersion 29')
      .replace(/release \{([\s\S]*?)signingConfig signingConfigs\.debug/, 'release {$1signingConfig null');
    return mod;
  });

  return withDangerousMod(config, ['android', (mod) => {
    writeCloudSettings(mod.modRequest.projectRoot);
    return mod;
  }]);
};
