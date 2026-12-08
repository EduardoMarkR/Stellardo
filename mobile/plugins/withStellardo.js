const { copyFileSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');
const {
  AndroidConfig, withAndroidManifest, withAppBuildGradle, withDangerousMod, withMainApplication, withStringsXml,
} = require('expo/config-plugins');

const webFiles = [
  'index.html', 'style.css', 'wallet.css', 'app.js', 'cloud-client.js', 'wallet.js',
  'wallet-tools.mjs', 'wallet-data.mjs', 'statement.mjs', 'multiplayer.js', 'relationship.js',
  'finance-coach.js', 'chores.js', 'household-tasks.mjs', 'recipes.mjs', 'cooking.js',
  'fit-menu.mjs', 'fit.js', 'assets/marca-coracao.png', 'assets/marca-nome.png',
];

function cloudSettings(projectRoot) {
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
  return { key, origin: `https://${project}.supabase.co` };
}

function replaceOnce(source, search, replacement) {
  if (source.includes(replacement)) return source;
  if (!source.includes(search)) throw new Error(`O modelo Android do Expo mudou: ${search}`);
  return source.replace(search, replacement);
}

module.exports = function withStellardo(config) {
  config = withMainApplication(config, (mod) => {
    mod.modResults.contents = replaceOnce(mod.modResults.contents, 'PackageList(this).packages.apply {',
      'PackageList(this).packages.apply {\n          add(StellardoPackage())');
    return mod;
  });

  config = withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:usesCleartextTraffic'] = 'false';
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = replaceOnce(mod.modResults.contents, 'minSdkVersion rootProject.ext.minSdkVersion', 'minSdkVersion 29');
    const release = /release \{([\s\S]*?)signingConfig signingConfigs\.debug/;
    mod.modResults.contents = mod.modResults.contents.replace(release, 'release {$1signingConfig null');
    return mod;
  });

  config = withStringsXml(config, (mod) => {
    const { origin } = cloudSettings(mod.modRequest.projectRoot);
    mod.modResults = AndroidConfig.Strings.setStringItem([
      { $: { name: 'cloud_origin', translatable: 'false' }, _: origin },
    ], mod.modResults);
    return mod;
  });

  return withDangerousMod(config, ['android', (mod) => {
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const root = join(projectRoot, '..');
    const sourceDir = join(platformProjectRoot, 'app/src/main/java/br/com/stellardo/app');
    mkdirSync(sourceDir, { recursive: true });
    copyFileSync(join(root, 'android/src/br/com/stellardo/app/StellardoContent.java'), join(sourceDir, 'StellardoContent.java'));
    copyFileSync(join(projectRoot, 'native/StellardoPackage.java'), join(sourceDir, 'StellardoPackage.java'));

    const assets = join(platformProjectRoot, 'app/src/main/assets/web');
    for (const name of webFiles) {
      const target = join(assets, name);
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(join(root, name), target);
    }
    const { origin, key } = cloudSettings(projectRoot);
    writeFileSync(join(assets, 'cloud-config.js'),
      `window.stellardoCloudUrl = ${JSON.stringify(origin + '/functions/v1/stellardo')};\nwindow.stellardoCloudGateway = ${JSON.stringify(key)};\n`);
    return mod;
  }]);
};
