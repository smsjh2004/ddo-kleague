import * as Sentry from '@sentry/react-native';
import { onError } from './reportError';

// Crash reports go to Sentry once a DSN is set in EXPO_PUBLIC_SENTRY_DSN
// (.env.local for local builds, an EAS environment variable for store
// builds). Without one this does nothing, so builds made before the account
// existed behave exactly as before.
//
// Privacy: no user id, no IP, no screenshots. A report carries the error,
// its stack, the device model and OS, and the app version.
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

export function initCrashReporting() {
  if (!DSN) return false;
  Sentry.init({
    dsn: DSN,
    // Development errors stay on the developer's screen; only real builds report.
    enabled: !__DEV__,
    environment: __DEV__ ? 'development' : 'production',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    beforeSend(event) {
      if (event.user) delete event.user;
      return event;
    },
  });
  // Uncaught errors are caught by Sentry's own handler; everything reported
  // by hand (error boundary, caught failures) is forwarded here.
  onError((error, context) => {
    if (context && context.source === 'global') return;
    Sentry.captureException(error, { extra: context });
  });
  return true;
}
