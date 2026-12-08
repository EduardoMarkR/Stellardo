module.exports = {
  name: 'Stellardo',
  slug: 'stellardo',
  version: '1.3.0',
  orientation: 'portrait',
  icon: '../assets/marca-coracao.png',
  android: {
    package: 'br.com.stellardo.app',
    versionCode: 4,
    allowBackup: false,
    permissions: ['android.permission.INTERNET'],
    adaptiveIcon: {
      foregroundImage: '../assets/marca-coracao.png',
      backgroundColor: '#f8f6fc',
    },
  },
  plugins: ['./plugins/withStellardo', 'expo-secure-store', 'expo-notifications',
    ['expo-camera', { recordAudioAndroid: false, barcodeScannerEnabled: true }]],
};
