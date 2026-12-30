// Fully deletes the caller's account.
//
// The app can already wipe its own rows through RLS, but the auth.users row
// itself is off-limits to the anon key - removing it needs the service-role
// key, which must never ship inside the app. Hence this function.
//
// The target user is always derived from the caller's own JWT, never from the
// request body, so a user can only ever delete themselves.
//
// Everything else disappears with it: profiles has
//   references auth.users(id) on delete cascade
// and diary_logs / expenses / goods / friendships all cascade off profiles
// (see supabase/schema.sql).
//
// Storage files do not cascade, so the user's folder in the `photos` bucket
// (<userId>/logs, /goods, /avatar) is emptied first. If that fails the
// account is kept, so the user can try again and nothing is left behind.
//
// Deploy:  npx supabase functions deploy delete-account
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { revokeApple } from './apple.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const BUCKET = 'photos';
const PAGE = 100;
const APPLE_CLIENT_ID = 'com.kleaguediary.app';

// Every file path under a folder, following subfolders and paging past 100.
async function listFiles(admin: ReturnType<typeof createClient>, folder: string): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(BUCKET).list(folder, { limit: PAGE, offset });
    if (error) throw error;
    for (const entry of data ?? []) {
      const path = `${folder}/${entry.name}`;
      // Entries without an id are subfolders.
      if (entry.id) out.push(path);
      else out.push(...(await listFiles(admin, path)));
    }
    if (!data || data.length < PAGE) return out;
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Missing Authorization header' }, 401);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } }
  );

  const { data: { user }, error: userError } = await admin.auth.getUser(token);
  if (userError || !user) return json({ error: 'Invalid session' }, 401);

  try {
    const paths = await listFiles(admin, user.id);
    for (let i = 0; i < paths.length; i += PAGE) {
      const { error } = await admin.storage.from(BUCKET).remove(paths.slice(i, i + PAGE));
      if (error) throw error;
    }
  } catch (e) {
    return json({ error: `photo cleanup failed: ${(e as Error).message}` }, 500);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json({ error: deleteError.message }, 500);

  // Last, and never a reason to fail: the account is already gone. Accounts
  // without Apple login send no code.
  const { appleCode } = await req.json().catch(() => ({}));
  if (typeof appleCode === 'string' && appleCode) {
    try {
      await revokeApple(appleCode, {
        clientId: APPLE_CLIENT_ID,
        teamId: Deno.env.get('APPLE_TEAM_ID')!,
        keyId: Deno.env.get('APPLE_KEY_ID')!,
        privateKey: Deno.env.get('APPLE_PRIVATE_KEY')!,
      });
    } catch (e) {
      console.error('Apple token not revoked:', (e as Error).message);
    }
  }

  return json({ ok: true });
});
