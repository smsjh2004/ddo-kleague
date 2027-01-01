import test from 'node:test';
import assert from 'node:assert/strict';
import { needsGuide, finishGuide, forgetPhoneGuides } from '../utils/coachSeen.js';

// One server with accounts, and phones that each keep their own storage.
function server() {
  const users = {};
  return {
    users,
    phone() {
      const kept = new Map();
      const phone = { user: null, online: true };
      phone.store = {
        getItem: async (key, fallback) => (kept.has(key) ? kept.get(key) : fallback),
        setItem: async (key, value) => { kept.set(key, value); },
        removeItem: async (key) => { kept.delete(key); },
      };
      const copy = () => structuredClone({ id: phone.user, user_metadata: users[phone.user] });
      phone.login = (id) => { users[id] ||= {}; phone.user = id; phone.session = { user: copy() }; };
      phone.client = { auth: {
        getSession: async () => ({ data: { session: phone.session } }),
        getUser: async () => (phone.online ? { data: { user: copy() } } : { data: { user: null }, error: new Error('offline') }),
        updateUser: async ({ data }) => {
          if (!phone.online) return { error: new Error('offline') };
          Object.assign(users[phone.user], data);
          phone.session = { user: copy() };
          return {};
        },
      } };
      phone.needs = (id) => needsGuide(phone.client, phone.store, id);
      phone.finish = (id) => finishGuide(phone.client, phone.store, id);
      return phone;
    },
  };
}

test('a guide shows once per account, not once per phone', async () => {
  const s = server();
  const a = s.phone();
  const b = s.phone();
  a.login('one');
  b.login('one');
  assert.equal(await a.needs('schedule'), true);
  await a.finish('schedule');
  assert.equal(await a.needs('schedule'), false);
  assert.equal(await b.needs('schedule'), false, 'same account, other phone');
  assert.equal(await b.needs('record'), true);
  a.login('two');
  assert.equal(await a.needs('schedule'), true, 'other account, same phone');
});

test('a guide finished offline reaches the account later', async () => {
  const s = server();
  const a = s.phone();
  a.login('one');
  a.online = false;
  assert.equal(await a.needs('record'), false, 'unknown, so not now');
  await a.finish('schedule').catch(() => {});
  a.online = true;
  assert.equal(await a.needs('schedule'), false);
  assert.deepEqual(s.users.one.coach_seen, { schedule: true });
});

test('the old per-phone record goes to the account in use, never to a new one', async () => {
  const s = server();
  const a = s.phone();
  await a.store.setItem('kleague_coach_seen', { schedule: true });
  a.login('one');
  assert.equal(await a.needs('schedule'), false);
  a.login('two');
  assert.equal(await a.needs('schedule'), true);

  const b = s.phone();
  await b.store.setItem('kleague_coach_seen', { schedule: true });
  b.login('new');
  await forgetPhoneGuides(b.store);
  assert.equal(await b.needs('schedule'), true);
});
