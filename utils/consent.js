import { storage } from './storage';
import { withTimeout } from './async';

// Effective date of the terms and policy the fan agreed to. Raise it together
// with the dates in legal/*.md.
export const LEGAL_VERSION = '2027-02-01';
const keyOf = (userId) => `kleague_consent_pending:${userId}`;

// Signing up asks once per account; logging in again does not.
export const hasAgreed = (user) => !!user?.user_metadata?.terms_agreed_at;

// The record waits on the device until the server has it, also after a restart.
export const rememberConsent = (userId) => storage.setItem(keyOf(userId), {
  terms_version: LEGAL_VERSION,
  terms_agreed_at: new Date().toISOString(),
  age_over_14: true,
});

// Kept in the account's own metadata: no table needed, deleted with the account.
export async function sendConsent(client, userId) {
  const consent = await storage.getItem(keyOf(userId), null);
  if (!consent) return;
  const { error } = await withTimeout(client.auth.updateUser({ data: consent }));
  if (!error) await storage.removeItem(keyOf(userId));
}
