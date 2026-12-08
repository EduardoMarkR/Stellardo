module.exports = {
  name: 'Stellardo',
  slug: 'stellardo',
  version: '1.2.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: '../assets/marca-coracao.png',
  android: {
    package: 'br.com.stellardo.app',
    versionCode: 3,
    allowBackup: false,
    permissions: ['android.permission.INTERNET'],
    adaptiveIcon: {
      foregroundImage: '../assets/marca-coracao.png',
      backgroundColor: '#f8f6fc',
    },
  },
  plugins: ['./plugins/withStellardo'],
};
