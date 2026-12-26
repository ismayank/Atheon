module.exports = ({ config }) => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) return config;
  const match = /^([a-zA-Z0-9-]+)\.apps\.googleusercontent\.com$/.exec(iosClientId);
  if (!match) throw new Error('Expected an iOS OAuth client ID in EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID.');
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ['@react-native-google-signin/google-signin', { iosUrlScheme: `com.googleusercontent.apps.${match[1]}` }],
    ],
  };
};
