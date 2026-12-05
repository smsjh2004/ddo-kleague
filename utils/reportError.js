// One place every caught error goes. Today it only logs in development; a
// crash-reporting service (Sentry and the like) plugs in with onError() once
// an account exists, without touching the call sites.
const sinks = [];

export function onError(sink) {
  sinks.push(sink);
  return () => {
    const i = sinks.indexOf(sink);
    if (i >= 0) sinks.splice(i, 1);
  };
}

export function reportError(error, context = {}) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) console.warn('[reportError]', error, context);
  sinks.forEach((sink) => {
    try { sink(error, context); } catch (e) { /* a broken sink must not throw again */ }
  });
}

// Uncaught JS errors pass through reportError, then on to React Native's own
// handler, so a fatal error still behaves as before.
export function installGlobalErrorHandler() {
  const ErrorUtils = typeof global !== 'undefined' ? global.ErrorUtils : undefined;
  if (!ErrorUtils || !ErrorUtils.setGlobalHandler) return;
  const previous = ErrorUtils.getGlobalHandler ? ErrorUtils.getGlobalHandler() : null;
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    reportError(error, { fatal: !!isFatal, source: 'global' });
    if (previous) previous(error, isFatal);
  });
}
