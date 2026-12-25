import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');

test('a new database gets the departed friends table too', () => {
  const migration = read('supabase/migration_departed_friends.sql');
  assert.ok(read('supabase/schema.sql').includes(migration.slice(migration.indexOf('-- Friends who deleted')).trim()));
});

test('nothing about a person who left is kept', () => {
  const [, columns] = read('supabase/schema.sql').match(/create table if not exists departed_friends \(\n([\s\S]*?)\n\);/);
  assert.deepEqual(columns.split('\n').map((line) => line.trim().split(' ')[0]), ['id', 'owner_id', 'left_at']);
});

test('the friend link shows its own wide picture, which exists', () => {
  const [, image] = read('docs/friend.html').match(/og:image" content="https:\/\/ddojik\.com\/([^"]+)"/);
  assert.notEqual(image, 'icon.png');
  assert.ok(existsSync(new URL(`docs/${image}`, root)));
});
