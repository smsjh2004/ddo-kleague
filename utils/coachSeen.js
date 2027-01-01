import { withTimeout } from './async.js';
import { COACH_SEEN_KEY, hasSeen, markSeen } from './coachMarks.js';

// Which first-visit guides an account has seen. Kept in the account's own
// metadata, so a new phone does not show them again and a new account on the
// same phone does. The copy on the device answers offline.
const keyOf = (userId) => `${COACH_SEEN_KEY}:${userId}`;
const mapOf = (value) => (value && typeof value === 'object' ? value : {});

async function save(client, seen) {
  const { error } = await withTimeout(client.auth.updateUser({ data: { coach_seen: seen } }));
  if (error) throw error;
}

// Guides used to be remembered per phone. That record goes to the account
// already using the phone; a new account must not take it over.
export const forgetPhoneGuides = (store) => store.removeItem(COACH_SEEN_KEY);

// True only when this account has surely not seen the guide: without an answer
// from the server it waits for the next visit.
export async function needsGuide(client, store, id) {
  const { data } = await withTimeout(client.auth.getSession(), 5000);
  const user = data?.session?.user;
  if (!user) return false;
  const old = mapOf(await store.getItem(COACH_SEEN_KEY, null));
  const local = { ...old, ...mapOf(await store.getItem(keyOf(user.id), null)) };
  if (Object.keys(old).length) {
    await store.setItem(keyOf(user.id), local);
    await forgetPhoneGuides(store);
  }
  // The saved session can be older than what another phone wrote.
  const fresh = await withTimeout(client.auth.getUser(), 8000).catch(() => null);
  const remote = fresh?.data?.user ? mapOf(fresh.data.user.user_metadata?.coach_seen) : null;
  // Send what an offline visit, or the old record, left on this phone.
  if (remote && Object.keys(local).some((key) => !remote[key])) {
    await save(client, { ...remote, ...local }).catch(() => {});
  }
  return !!remote && !hasSeen(remote, id) && !hasSeen(local, id);
}

export async function finishGuide(client, store, id) {
  const { data } = await withTimeout(client.auth.getSession(), 5000);
  const user = data?.session?.user;
  if (!user) return;
  const local = markSeen(await store.getItem(keyOf(user.id), null), id);
  await store.setItem(keyOf(user.id), local);
  await save(client, { ...mapOf(user.user_metadata?.coach_seen), ...local });
}
