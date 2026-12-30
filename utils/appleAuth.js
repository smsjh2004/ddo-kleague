// Sign in with Apple exists only on iOS: Metro picks appleAuth.ios.js there,
// and this stub on Android and web, so neither bundles the Apple package.
export const HAS_APPLE_LOGIN = false;

export function AppleButton() {
  return null;
}

export const askApple = () => Promise.resolve(null);
