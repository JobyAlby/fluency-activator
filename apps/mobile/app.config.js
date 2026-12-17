const localHttp = process.env.FLUENCY_ALLOW_LOCAL_HTTP === '1';

module.exports = {
  name: 'Fluency Activator',
  slug: 'fluency-activator',
  scheme: 'fluency-activator',
  version: '0.1.0',
  platforms: ['android'],
  android: {
    package: 'com.fluencyactivator.studio',
    versionCode: 1,
    permissions: ['RECORD_AUDIO', 'INTERNET'],
  },
  plugins: [
    'expo-dev-client',
    'expo-speech-recognition',
    ['expo-audio', { recordAudioAndroid: false }],
    ['expo-build-properties', { android: { usesCleartextTraffic: localHttp } }],
  ],
};
