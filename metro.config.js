// Expo's default Metro config, plus Sentry's debug IDs so each uploaded source
// map matches the bundle it came from.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
