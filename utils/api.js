import { supabase } from './supabaseClient';
import { USE_DUMMY_DATA } from '../constants/devFlags';
import { storeAll, isRef, photosOf } from './photoRefs';
import { stadiumName } from '../constants/TeamData';
import { uploadPhoto, removeFolder, signPhotos } from './photos';

export { supabase };

async function safeCall(label, fn) {
  // Dummy mode (dev only) keeps sample data off the real account.
  if (USE_DUMMY_DATA) return null;
  if (!supabase) {
    console.warn(`[api] Supabase가 아직 설정되지 않아 "${label}" 요청을 건너뜁니다. constants/supabaseConfig.js에 URL/key를 입력해 주세요.`);
    return null;
  }
  try {
    const { error, data } = await fn();
    if (error) {
      console.warn(`[api] ${label} 실패:`, error.message);
      return null;
    }
    return await signPhotos(data);
  } catch (err) {
    console.warn(`[api] ${label} 오류:`, err.message);
    return null;
  }
}

// Friend screens tell the fan why something failed, so these calls throw the
// cause (see utils/apiError.js) instead of returning null.
async function friendCall(label, fn) {
  try {
    if (USE_DUMMY_DATA || !supabase) throw Object.assign(new Error('not connected'), { code: 'NOT_CONNECTED' });
    const { error, data, status } = await fn();
    if (error) throw Object.assign(new Error(error.message), { code: error.code || '', status });
    return await signPhotos(data);
  } catch (err) {
    console.warn(`[api] ${label} 실패:`, err.message);
    throw err;
  }
}

// Startup must distinguish a missing row from a failed/offline request.
export async function getProfileForSession(userId, signal) {
  if (!supabase) throw new Error('로그인 서버에 연결할 수 없어요.');
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle().abortSignal(signal);
  if (error) throw error;
  return signPhotos(data);
}

export async function saveProfileForSession(userId, { nickname, myTeam, avatarUrl }) {
  if (!supabase) throw new Error('로그인 서버에 연결할 수 없어요.');
  // A failed avatar upload must not block saving the profile.
  const { stored: [avatar] } = await storeAll([avatarUrl || null], (uri) => uploadPhoto(`${userId}/avatar`, uri));
  const { data, error } = await supabase.from('profiles').upsert({
    id: userId, nickname, my_team: myTeam || null, avatar_url: avatar,
    updated_at: new Date().toISOString(),
  }).select().single();
  if (error) throw error;
  return signPhotos(data);
}

// True once the profile row (and everything that cascades off it) is gone.
export async function deleteProfileRemote(userId) {
  if (USE_DUMMY_DATA || !supabase) return false;
  const { data, error } = await supabase.from('profiles').delete().eq('id', userId).select('id');
  if (error) {
    console.warn('[api] 회원탈퇴 실패:', error.message);
    return false;
  }
  return Array.isArray(data) && data.length > 0;
}

// Removes the auth.users row too, which the anon key can't touch - see
// supabase/functions/delete-account. Everything else cascades off it, so this
// alone is a full purge. Returns false if the call failed, letting the caller
// fall back to deleting just the profile row.
// appleCode lets the server also end the Sign in with Apple link.
export async function deleteAccountRemote(appleCode) {
  const result = await safeCall('계정 삭제', () =>
    supabase.functions.invoke('delete-account', { method: 'POST', body: { appleCode } })
  );
  return result?.ok === true;
}

// Diary, expense and goods writes. These throw on failure so the outbox
// (utils/outbox.js) can keep the change and send it again.
const logRow = (userId, log) => ({
  id: log.id,
  user_id: userId,
  home_team: log.homeTeam,
  away_team: log.awayTeam,
  home_score: log.homeScore,
  away_score: log.awayScore,
  match_date: log.date,
  stadium: log.stadium,
  rating: log.rating,
  photo_url: log.photo || null,
  photo_urls: log.photos && log.photos.length > 0 ? log.photos : null,
  review: log.review || '',
  companion: log.companion || '혼관',
  companion_friend_ids: log.companionFriendIds && log.companionFriendIds.length > 0 ? log.companionFriendIds : null,
  weather: log.weather || '☀️맑음',
  referee_score: log.refereeScore,
  // Left out by logs from before it existed, so they never overwrite it.
  ...(log.refereeName === undefined ? null : { referee_name: log.refereeName || null }),
  updated_at: new Date().toISOString(),
});

const expenseRow = (userId, expense) => ({
  id: expense.id,
  user_id: userId,
  match_id: expense.matchId || null,
  match_title: expense.matchTitle || '',
  expense_date: expense.date,
  category: expense.category,
  amount: expense.amount,
  memo: expense.memo || '',
  goods_id: expense.goodsId || null,
});

const goodsRow = (userId, goods) => ({
  id: goods.id,
  user_id: userId,
  name: goods.name,
  category: goods.category || null,
  photo_url: goods.photoUrl || null,
});

async function must(query) {
  const { error } = await query;
  if (error) throw error;
}

async function replaceLinks(column, id, rows) {
  await must(supabase.from('goods_logs').delete().eq(column, id));
  if (rows.length > 0) await must(supabase.from('goods_logs').insert(rows));
}

const isNoRefereeName = (error) => error.code === 'PGRST204' && /referee_name/.test(error.message || '');

async function writeLog(userId, log) {
  const photos = photosOf(log);
  const { stored, error } = await storeAll(photos, (uri) => uploadPhoto(`${userId}/logs/${log.id}`, uri));
  const row = logRow(userId, { ...log, photos: stored, photo: stored[0] || null });
  const { error: refused } = await supabase.from('diary_logs').upsert(row);
  // Until supabase/migration_referee_name.sql has run there is no such column. The diary is
  // saved without the name; one with a name also stays queued, to be sent whole later.
  if (refused && isNoRefereeName(refused)) {
    const { referee_name: name, ...rest } = row;
    await must(supabase.from('diary_logs').upsert(rest));
    if (name) throw Object.assign(new Error('심판 이름 칸이 아직 없어요.'), { code: '42703' });
  } else if (refused) throw refused;
  if (error) throw error;
}

async function writeGoods(userId, goods) {
  const { stored: [photoUrl], error } = await storeAll([goods.photoUrl || null], (uri) => uploadPhoto(`${userId}/goods/${goods.id}`, uri));
  await must(supabase.from('goods').upsert(goodsRow(userId, { ...goods, photoUrl })));
  if (error) throw error;
}

// Leftover files are only wasted space, so cleanup never holds up the queue.
const dropPhotos = (folder) => removeFolder(folder).catch((e) => console.warn('[photos] 정리 실패:', e.message));

export const removeAllPhotos = (userId) => removeFolder(userId);

export async function sendWrite(userId, op) {
  if (!supabase) throw new Error('Supabase가 설정되지 않았어요.');
  // Signed out, a delete would "succeed" on zero rows and be lost.
  const { data } = await supabase.auth.getSession();
  if (data?.session?.user.id !== userId) throw new Error('로그인이 풀렸어요.');
  switch (op.type) {
    case 'upsertLog': return writeLog(userId, op.item);
    case 'deleteLog':
      await must(supabase.from('diary_logs').delete().eq('id', op.id).eq('user_id', userId));
      return dropPhotos(`${userId}/logs/${op.id}`);
    case 'upsertExpense': return must(supabase.from('expenses').upsert(expenseRow(userId, op.item)));
    case 'deleteExpense': return must(supabase.from('expenses').delete().eq('id', op.id).eq('user_id', userId));
    case 'upsertGoods': return writeGoods(userId, op.item);
    case 'deleteGoods':
      await must(supabase.from('goods').delete().eq('id', op.id));
      return dropPhotos(`${userId}/goods/${op.id}`);
    case 'logLinks':
      return replaceLinks('diary_log_id', op.id, op.goodsIds.map((goodsId) => ({ goods_id: goodsId, diary_log_id: op.id })));
    case 'goodsLinks':
      return replaceLinks('goods_id', op.id, op.logIds.map((logId) => ({ goods_id: op.id, diary_log_id: logId })));
    case 'upsertCharacter': return saveCharacter(op.item);
    default: throw new Error(`알 수 없는 저장 작업: ${op.type}`);
  }
}

// Character and closet. Until supabase/migration_characters.sql has run the
// function is missing; that must not hold up the diary writes queued behind
// it, so the save is dropped (the phone keeps its own copy and sends it again
// with the next change).
const MISSING = /PGRST202|PGRST205|42P01|42883/;
async function saveCharacter(c) {
  const { error } = await supabase.rpc('save_character', {
    p_animal: c.animal || null,
    p_owned: c.owned,
    p_equipped: c.equipped,
    // The saved markings ride along inside the marking json.
    p_marking: { ...(c.marking || { name: '', number: '' }), saved: c.savedMarkings || [] },
    p_ad: c.ad || { points: 0, watched: 0, day: '', count: 0 },
    p_purchases: c.purchases || {},
    p_spent: c.spent,
    p_points: c.points,
    p_level: c.level,
  });
  if (!error) return;
  if (MISSING.test(error.code || '')) {
    console.warn('[api] 캐릭터 저장 건너뜀 (서버 준비 전):', error.message);
    return;
  }
  throw error;
}

// The saved character row, {} when there is none yet, null when the read failed.
export async function getCharacter(userId) {
  if (USE_DUMMY_DATA || !supabase) return null;
  try {
    const { data, error } = await supabase.from('characters').select('*').eq('user_id', userId).maybeSingle();
    if (error) {
      console.warn('[api] 캐릭터 조회 실패:', error.message);
      // No table yet: treat as no row, or the whole read would retry forever.
      return MISSING.test(error.code || '') ? {} : null;
    }
    return data || {};
  } catch (err) {
    console.warn('[api] 캐릭터 조회 오류:', err.message);
    return null;
  }
}

// Raw rows come back snake_case - re-shape into the camelCase log objects
// the rest of the client (DiaryListScreen, AnalysisScreen, achievements...)
// already expects, matching exactly what DiaryWriteScreen builds on save.
export async function listDiaryLogs(userId) {
  const rows = await safeCall('직관일지 목록 조회', () =>
    supabase.from('diary_logs').select('*').eq('user_id', userId).order('match_date', { ascending: false })
  );
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    homeTeam: r.home_team,
    awayTeam: r.away_team,
    homeScore: r.home_score,
    awayScore: r.away_score,
    date: r.match_date,
    stadium: stadiumName(r.stadium),
    rating: r.rating,
    photos: r.photo_urls && r.photo_urls.length > 0 ? r.photo_urls : (r.photo_url ? [r.photo_url] : []),
    photo: r.photo_url || (r.photo_urls && r.photo_urls[0]) || null,
    review: r.review || '',
    companion: r.companion || '혼관',
    companionFriendIds: r.companion_friend_ids || [],
    weather: r.weather || '☀️맑음',
    refereeScore: r.referee_score,
    refereeName: r.referee_name || '',
  }));
}

export async function listExpenses(userId) {
  const rows = await safeCall('지출 목록 조회', () =>
    supabase.from('expenses').select('*').eq('user_id', userId).order('expense_date', { ascending: false })
  );
  if (!rows) return null;
  return rows.map((r) => ({
    id: r.id,
    matchId: r.match_id,
    matchTitle: r.match_title || '',
    date: r.expense_date,
    category: r.category,
    amount: r.amount,
    memo: r.memo || '',
    goodsId: r.goods_id || null,
  }));
}

export async function listGoods(userId) {
  return safeCall('굿즈 목록 조회', () =>
    supabase.from('goods').select('*').eq('user_id', userId).order('created_at', { ascending: false })
  );
}

export async function listGoodsLogLinks(userId) {
  return safeCall('굿즈 착용 경기 조회', () =>
    supabase.from('goods_logs').select('goods_id, diary_log_id, goods!inner(user_id)').eq('goods.user_id', userId)
  );
}

// 8-char friend code, skipping lookalike characters (0/O, 1/I/L) since users
// will read these aloud or retype them from a shared message.
function generateFriendCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

// Returns the user's friend code, making one when the account has none yet.
// Retries a few times on the (unlikely) unique-constraint collision.
export async function ensureFriendCode(userId) {
  return friendCall('친구코드 확인', async () => {
    const existing = await supabase.from('profiles').select('friend_code').eq('id', userId).maybeSingle();
    if (existing.error) return existing;
    if (existing.data?.friend_code) return { data: existing.data.friend_code, error: null };

    for (let i = 0; i < 3; i++) {
      const code = generateFriendCode();
      const upd = await supabase.from('profiles').update({ friend_code: code }).eq('id', userId).is('friend_code', null).select('friend_code').maybeSingle();
      if (upd.data) return { data: upd.data.friend_code, error: null };
      // No row without a code: another call made one first. Use that one.
      if (!upd.error) return supabase.from('profiles').select('friend_code').eq('id', userId).single().then(({ data, error }) => ({ data: data?.friend_code, error }));
    }
    return { data: null, error: { message: '친구코드를 만들지 못했어요' } };
  });
}

export async function findProfileByFriendCode(code) {
  const found = await friendCall('친구코드 검색', () =>
    // Strangers' profiles are not readable directly - only by exact code.
    supabase.rpc('find_profile_by_friend_code', { p_code: code }).maybeSingle()
  );
  // A stranger's photo cannot be signed until a request links the two of
  // you; show the placeholder instead of a broken image.
  return found && isRef(found.avatar_url) ? { ...found, avatar_url: null } : found;
}

// Friendship rows between two people, whichever of them asked. See relationOf.
export async function listFriendshipsWith(userId, otherId) {
  return friendCall('친구 관계 조회', () =>
    supabase.from('friendships').select('requester_id, status')
      .in('requester_id', [userId, otherId]).in('addressee_id', [userId, otherId])
  );
}

// Request/accept model - one directional row (requester -> addressee) with
// a status, rather than two symmetric rows (see migration_friends.sql).
// If the addressee already sent US a pending request, accept that instead
// of creating a crossed pending pair.
export async function sendFriendRequest(requesterId, addresseeId) {
  return friendCall('친구 요청 보내기', async () => {
    const reverse = await supabase.from('friendships').select('status')
      .eq('requester_id', addresseeId).eq('addressee_id', requesterId).maybeSingle();
    if (reverse.error) return reverse;
    if (reverse.data) {
      if (reverse.data.status === 'pending') {
        return supabase.from('friendships')
          .update({ status: 'accepted', updated_at: new Date().toISOString() })
          .eq('requester_id', addresseeId).eq('addressee_id', requesterId)
          .select();
      }
      return { data: reverse.data, error: null }; // already friends - no-op
    }
    // Plain insert: the requester has no right to rewrite an existing row.
    const created = await supabase.from('friendships')
      .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' })
      .select();
    // 23505: this request already exists - nothing to change.
    if (created.error?.code === '23505') return { data: [], error: null };
    return created;
  });
}

export async function acceptFriendRequest(requesterId, addresseeId) {
  return friendCall('친구 요청 수락', () =>
    supabase.from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('requester_id', requesterId).eq('addressee_id', addresseeId)
  );
}

export async function rejectFriendRequest(requesterId, addresseeId) {
  return friendCall('친구 요청 거절', () =>
    supabase.from('friendships').delete()
      .eq('requester_id', requesterId).eq('addressee_id', addresseeId).eq('status', 'pending')
  );
}

// Takes back a request that is still waiting. False when there was nothing to
// take back (just accepted or turned down); a friendship is never touched.
export async function cancelFriendRequest(userId, addresseeId) {
  const rows = await friendCall('보낸 요청 취소', () =>
    supabase.from('friendships').delete()
      .eq('requester_id', userId).eq('addressee_id', addresseeId).eq('status', 'pending')
      .select('addressee_id')
  );
  return rows.length > 0;
}

// Requests I sent that are still waiting. Only ids and dates: the server hides
// the other person's profile until they accept.
export async function listSentRequests(userId) {
  return friendCall('보낸 친구 요청 조회', () =>
    supabase.from('friendships').select('addressee_id, created_at')
      .eq('requester_id', userId).eq('status', 'pending')
      .order('created_at', { ascending: false })
  );
}

// Requests sent TO me that I haven't responded to yet.
export async function listPendingRequests(userId) {
  return friendCall('받은 친구 요청 조회', () =>
    supabase.from('friendships')
      .select('requester_id, created_at, requester:profiles!friendships_requester_id_fkey(id, nickname, my_team, avatar_url, friend_code)')
      .eq('addressee_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
  );
}

// Accepted relationships in either direction - the caller resolves which
// side (requester/addressee) is "the other person" per row.
export async function listFriends(userId) {
  return friendCall('친구 목록 조회', () =>
    supabase.from('friendships')
      .select(`
        requester_id, addressee_id, created_at,
        requester:profiles!friendships_requester_id_fkey(id, nickname, my_team, avatar_url, friend_code),
        addressee:profiles!friendships_addressee_id_fkey(id, nickname, my_team, avatar_url, friend_code)
      `)
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false })
  );
}

// Raw rows (snake_case) for a friend's profile/feed view - the caller maps
// these into the camelCase shape utils/achievements.js and the feed cards use.
export async function listFriendDiaryLogs(friendId) {
  return friendCall('친구 직관일지 조회', () =>
    supabase.from('diary_logs')
      .select('id, home_team, away_team, home_score, away_score, match_date, stadium, rating, weather, companion, referee_score, photo_url, photo_urls, review')
      .eq('user_id', friendId)
      .order('match_date', { ascending: false })
  );
}

// Merged, newest-first feed across every friend at once - each row carries
// its author's profile so the combined feed can show whose match it is.
export async function listFriendsFeed(friendIds) {
  if (!friendIds || friendIds.length === 0) return [];
  return friendCall('친구 피드 조회', () =>
    supabase.from('diary_logs')
      .select(`
        id, user_id, home_team, away_team, home_score, away_score, match_date, stadium,
        rating, weather, companion, referee_score, photo_url, photo_urls, review,
        author:profiles!diary_logs_user_id_fkey(id, nickname, my_team, avatar_url)
      `)
      .in('user_id', friendIds)
      .order('match_date', { ascending: false })
      .limit(50)
  );
}

export async function removeFriend(userId, otherId) {
  return friendCall('친구 삭제', async () => {
    const d1 = await supabase.from('friendships').delete().eq('requester_id', userId).eq('addressee_id', otherId);
    if (d1.error) return d1;
    return supabase.from('friendships').delete().eq('requester_id', otherId).eq('addressee_id', userId);
  });
}

// Friends who deleted their account: [{ id, left_at }] with nothing about who
// they were (supabase/migration_departed_friends.sql), or null when the read failed.
export async function listDepartedFriends(userId) {
  return safeCall('탈퇴한 친구 조회', () =>
    supabase.from('departed_friends').select('id, left_at')
      .eq('owner_id', userId)
      .order('left_at', { ascending: false })
  );
}

export async function removeDepartedFriend(userId, id) {
  return friendCall('탈퇴한 친구 지우기', () =>
    supabase.from('departed_friends').delete().eq('owner_id', userId).eq('id', id)
  );
}

// Report and block (supabase/migration_report_block.sql). These return
// { ok, code } instead of data, because both RPCs return nothing on success:
// a null from safeCall could not tell success from failure.
async function actionCall(label, fn) {
  if (USE_DUMMY_DATA || !supabase) return { ok: false, code: 'offline' };
  try {
    const { error } = await fn();
    if (!error) return { ok: true };
    console.warn(`[api] ${label} 실패:`, error.message);
    if (/PGRST202|42883/.test(error.code || '')) return { ok: false, code: 'not_ready' };
    if (error.code === '54000') return { ok: false, code: 'too_many' };
    return { ok: false, code: error.code || 'error' };
  } catch (err) {
    console.warn(`[api] ${label} 오류:`, err.message);
    return { ok: false, code: 'network' };
  }
}

export const REPORT_REASONS = [
  { key: 'spam', label: '스팸·광고' },
  { key: 'abuse', label: '욕설·비하·괴롭힘' },
  { key: 'sexual', label: '음란하거나 폭력적인 내용' },
  { key: 'privacy', label: '개인정보 노출' },
  { key: 'other', label: '기타' },
];

// logId: a diary entry of theirs, or null to report the user.
export function reportUser(targetId, logId, reason, detail) {
  return actionCall('신고', () => supabase.rpc('report_user', {
    p_target: targetId,
    p_log_id: logId || null,
    p_reason: reason,
    p_detail: (detail || '').slice(0, 500),
  }));
}

// Also ends any friendship or request with them (server side, one step).
export function blockUser(targetId) {
  return actionCall('차단', () => supabase.rpc('block_user', { p_target: targetId }));
}

export function unblockUser(userId, targetId) {
  return actionCall('차단 해제', () =>
    supabase.from('blocks').delete().eq('blocker_id', userId).eq('blocked_id', targetId));
}

// [{ blocked_id, blocked_nickname, created_at }], or null when the read failed.
export async function listBlocks(userId) {
  return safeCall('차단 목록 조회', () =>
    supabase.from('blocks')
      .select('blocked_id, blocked_nickname, created_at')
      .eq('blocker_id', userId)
      .order('created_at', { ascending: false })
  );
}
