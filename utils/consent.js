import { storage } from './storage';
import { withTimeout } from './async';

// Effective date of the terms and policy the fan agreed to. Raise it together
// with the dates in legal/*.md.
export const LEGAL_VERSION = '2027-02-01';
const KEY = 'kleague_consent_pending';

// The fan agrees before the Kakao page opens, so there is no account yet. The
// record waits on the device until the session arrives, also after a restart.
export const rememberConsent = () => storage.setItem(KEY, {
  terms_version: LEGAL_VERSION,
  terms_agreed_at: new Date().toISOString(),
  age_over_14: true,
});

// Kept in the account's own metadata: no table needed, deleted with the account.
export async function sendConsent(client) {
  const consent = await storage.getItem(KEY, null);
  if (!consent) return;
  const { error } = await withTimeout(client.auth.updateUser({ data: consent }));
  if (!error) await storage.removeItem(KEY);
}
