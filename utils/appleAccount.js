// Whether this account was made with, or is linked to, Sign in with Apple.
export function usesApple(user) {
  const { provider, providers } = user?.app_metadata || {};
  return provider === 'apple' || (Array.isArray(providers) && providers.includes('apple'));
}
