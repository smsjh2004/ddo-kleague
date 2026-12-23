// Character points, level and closet rules. Pure functions: points are
// recomputed from the diary every time, so they need no server storage;
// only what the fan bought and wears is kept (see App.js closet state).
import { stadiumName } from '../constants/TeamData.js';

export const POINTS = {
  diary: 100,      // one per match (date + teams), match day must have come
  detail: 30,      // the entry has a photo or a written review
  newStadium: 100, // first visit to a stadium
  achievement: 50, // each unlocked achievement
  goods: 50,       // each goods item registered in 굿즈 보관함
  bingoLine: 200,  // each completed line on the away-stadium bingo boards
};

// A rewarded ad watched to the end pays a random amount in steps of 10.
export const AD_REWARD = { min: 30, max: 100, step: 10 };

// Rewarded ads count at most this many times a day.
export const AD_DAILY_LIMIT = 5;

// 직관 경험치(=counted diary entries) needed for each level.
const LEVELS = [
  { level: 1, xp: 0, title: '새싹 직관러' },
  { level: 2, xp: 1, title: '직관 입문' },
  { level: 3, xp: 3, title: '단골 관중' },
  { level: 4, xp: 5, title: '원정러' },
  { level: 5, xp: 8, title: '시즌권자' },
  { level: 6, xp: 12, title: '골수팬' },
  { level: 7, xp: 17, title: '서포터' },
  { level: 8, xp: 23, title: '캡틴' },
  { level: 9, xp: 30, title: '레전드' },
  { level: 10, xp: 40, title: '명예의 전당' },
];

// App-own animals that borrow only the species of each club's mascot.
const TEAM_ANIMAL = {
  '울산 HD FC': 'tiger',
  '수원삼성블루윙즈': 'eagle',
  '인천 유나이티드 FC': 'seal',
  '성남 FC': 'magpie',
  '천안 시티 FC': 'squirrel',
  '전남 드래곤즈': 'dragon',
  '강원 FC': 'bear',
  '대전 하나 시티즌': 'bear',
  '김천 상무 FC': 'bear',
  '대구 FC': 'hedgehog',
  '서울 이랜드 FC': 'leopard',
};

export const ANIMALS = [
  { key: 'tiger', name: '호랑이', persona: '열혈 주장' },
  { key: 'eagle', name: '독수리', persona: '쿨한 에이스' },
  { key: 'seal', name: '물범', persona: '느긋한 먹보' },
  { key: 'magpie', name: '까치', persona: '응원단장' },
  { key: 'squirrel', name: '다람쥐', persona: '기록왕' },
  { key: 'dragon', name: '용', persona: '장난꾸러기' },
  { key: 'bear', name: '반달곰', persona: '든든한 골키퍼' },
  { key: 'hedgehog', name: '고슴도치', persona: '수줍은 막내' },
  { key: 'leopard', name: '표범', persona: '날쌘 윙어' },
];

export function defaultAnimal(myTeam) {
  return TEAM_ANIMAL[(myTeam || '').trim()] || 'tiger';
}

/* ---------- animals: two free, the rest bought with points ---------- */

export const ANIMAL_PRICE = 1000;
// A bought animal is kept in `owned` as animal_<key>, next to the items.
const animalItemId = (key) => `animal_${key}`;

// Free for everyone: the tiger and the animal of the fan's own club.
function isFreeAnimal(key, myTeam) {
  return key === 'tiger' || key === defaultAnimal(myTeam);
}

function isAnimalUnlocked(closet, key, myTeam) {
  return isFreeAnimal(key, myTeam) || (closet?.owned || []).includes(animalItemId(key));
}

// owned | free | buyable | short (not enough points).
export function animalStatus(closet, key, balance, myTeam) {
  if (isFreeAnimal(key, myTeam)) return 'free';
  if ((closet?.owned || []).includes(animalItemId(key))) return 'owned';
  return balance >= ANIMAL_PRICE ? 'buyable' : 'short';
}

// Pick an animal; a locked one is refused (the closet comes back unchanged).
export function chooseAnimal(closet, key, myTeam) {
  if (!ANIMALS.some((a) => a.key === key) || !isAnimalUnlocked(closet, key, myTeam)) return closet;
  return { ...closet, animal: key, updatedAt: Date.now() };
}

// Buying an animal also switches to it.
export function buyAnimal(closet, key, balance, myTeam) {
  const status = animalStatus(closet, key, balance, myTeam);
  if (!ANIMALS.some((a) => a.key === key)) return { ok: false, status: 'unknown', closet };
  if (status === 'short') return { ok: false, status, closet };
  if (status !== 'buyable') return { ok: true, status, closet: chooseAnimal(closet, key, myTeam) };
  return {
    ok: true,
    status: 'bought',
    closet: { ...closet, ...addPurchase(closet, animalItemId(key), ANIMAL_PRICE), animal: key, owned: [...closet.owned, animalItemId(key)], updatedAt: Date.now() },
  };
}

const matchKey = (log) => {
  const teams = [(log.homeTeam || '').trim(), (log.awayTeam || '').trim()].sort().join('|');
  return `${log.date}|${teams}`;
};

const hasDetail = (log) =>
  (Array.isArray(log.photos) && log.photos.length > 0) || !!log.photo || !!(log.review || '').trim();

// Entries that count: dated today or earlier, one per match.
export function countedLogs(logs, today) {
  const seen = new Set();
  const out = [];
  [...(logs || [])]
    .filter((l) => l && l.date && l.date <= today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .forEach((l) => {
      const k = matchKey(l);
      if (seen.has(k)) return;
      seen.add(k);
      out.push(l);
    });
  return out;
}

// extra: { goods, bingoLines, adPoints } - counts kept outside the diary.
export function earnings(logs, today, unlockedAchievements = 0, extra = {}) {
  const counted = countedLogs(logs, today);
  const stadiums = new Set(counted.map((l) => stadiumName(l.stadium)).filter(Boolean));
  const details = counted.filter(hasDetail).length;
  const rows = [
    { key: 'diary', label: '직관일지 등록', count: counted.length, amount: counted.length * POINTS.diary },
    { key: 'detail', label: '사진·소감 작성', count: details, amount: details * POINTS.detail },
    { key: 'newStadium', label: '새 구장 첫 방문', count: stadiums.size, amount: stadiums.size * POINTS.newStadium },
    { key: 'achievement', label: '업적 달성', count: unlockedAchievements, amount: unlockedAchievements * POINTS.achievement },
    { key: 'goods', label: '굿즈 등록', count: extra.goods || 0, amount: (extra.goods || 0) * POINTS.goods },
    { key: 'bingo', label: '원정 구장 빙고', count: extra.bingoLines || 0, amount: (extra.bingoLines || 0) * POINTS.bingoLine },
    { key: 'ad', label: '광고 보고 받기', count: extra.adWatched || 0, amount: extra.adPoints || 0 },
  ];
  return { rows, total: rows.reduce((s, r) => s + r.amount, 0), xp: counted.length };
}

// What a save added: rows whose amount went up.
export function earningsGained(before, after) {
  const rows = after.rows
    .map((r) => ({ ...r, amount: r.amount - (before.rows.find((b) => b.key === r.key)?.amount || 0) }))
    .filter((r) => r.amount > 0);
  return { rows, total: rows.reduce((s, r) => s + r.amount, 0) };
}

export function levelFor(xp) {
  let cur = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.xp) cur = l;
  const next = LEVELS.find((l) => l.xp > xp) || null;
  const span = next ? next.xp - cur.xp : 1;
  return { ...cur, next, toNext: next ? next.xp - xp : 0, progress: next ? (xp - cur.xp) / span : 1 };
}

// Face for the latest counted match; three losses in a row bring the cloud.
export function moodFor(logs, myTeam, today, outcomeOf) {
  const counted = countedLogs(logs, today);
  if (!counted.length) return { mood: 'idle', rain: false, last: null };
  // Another club's game leaves the mood of the fan's own last game.
  const outcomes = counted.map((l) => outcomeOf(l, myTeam)).filter((o) => o !== '관전');
  const last = outcomes[outcomes.length - 1];
  const tail = outcomes.slice(-3);
  const rain = tail.length === 3 && tail.every((o) => o === '패');
  const mood = last === '승' ? 'win' : last === '패' ? 'lose' : last === '무' ? 'draw' : 'idle';
  return { mood, rain, last: counted[counted.length - 1] };
}

/* ---------- closet ---------- */

// Items are generated from the fan's club colours, so every club gets a set
// without hand-drawn art. Prices in points; `level` locks an item until then.
export function closetCatalog(colors) {
  const [a, b = '#FFFFFF', c] = colors && colors.length ? colors : ['#1E4E9C', '#F6C343'];
  const three = c ? [a, b, c] : [a, b];
  return [
    { id: 'jersey_home', slot: 'jersey', name: '홈 유니폼', price: 0, jersey: { colors: [a, b], pattern: 'solid' } },
    { id: 'jersey_away', slot: 'jersey', name: '원정 유니폼', price: 300, jersey: { colors: ['#FFFFFF', a], pattern: 'solid' } },
    { id: 'jersey_third', slot: 'jersey', name: '서드 유니폼', price: 500, jersey: { colors: [b, a], pattern: 'solid' } },
    { id: 'jersey_stripes', slot: 'jersey', name: '세로줄', price: 400, jersey: { colors: [a, b], pattern: 'stripes' } },
    { id: 'jersey_hoops', slot: 'jersey', name: '가로띠', price: 400, jersey: { colors: three, pattern: 'hoops' } },
    { id: 'jersey_half', slot: 'jersey', name: '하프', price: 400, jersey: { colors: [a, b], pattern: 'half' } },
    { id: 'jersey_sash', slot: 'jersey', name: '어깨띠', price: 0, level: 6, jersey: { colors: [a, b], pattern: 'sash' } },
    { id: 'scarf_team', slot: 'scarf', name: '응원 머플러', price: 200, colors: [a, b] },
    { id: 'scarf_reverse', slot: 'scarf', name: '반전 머플러', price: 250, colors: [b, a] },
    { id: 'hat_team', slot: 'hat', name: '비니', price: 200, colors: [a, b] },
    { id: 'hat_reverse', slot: 'hat', name: '반전 비니', price: 250, colors: [b, a] },
    { id: 'hat_band', slot: 'hat', name: '이름 머리띠', price: 200, colors: [a, b], style: 'band' },
    { id: 'cheer_stick', slot: 'cheer', name: '응원봉', price: 350, colors: [a, b], cheer: 'stick' },
    { id: 'cheer_towel', slot: 'cheer', name: '슬로건 타월', price: 250, colors: [a, b], cheer: 'towel' },
    { id: 'bg_stadium', slot: 'bg', name: '낮 경기장', price: 150, bg: 'stadium' },
    { id: 'bg_night', slot: 'bg', name: '야간 경기', price: 0, level: 5, bg: 'night' },
  ];
}

export const SLOTS = [
  { key: 'jersey', label: '유니폼' },
  { key: 'marking', label: '마킹' }, // not an item slot: the marking editor
  { key: 'scarf', label: '머플러' },
  { key: 'hat', label: '모자' },
  { key: 'cheer', label: '응원도구' },
  { key: 'bg', label: '배경' },
];

// 최애 마킹: every new name and number costs points once. Paid markings stay
// in a list (newest first) for good and can be worn again for free. The worn
// marking is always one of them. Older copies had a one-off 'marking' unlock
// instead; the marking they wear is kept as paid.
export const MARKING = { id: 'marking', name: '최애 마킹', price: 300 };
const EMPTY_MARKING = { name: '', number: '' };
export const MAX_SAVED_MARKINGS = 50;

export function cleanMarking(m) {
  const name = String(m?.name ?? '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 6);
  const digits = String(m?.number ?? '').replace(/\D/g, '').slice(0, 4);
  return { name, number: digits === '' ? '' : String(Number(digits)).slice(0, 2) };
}

const sameMarking = (a, b) => a.name === b.name && a.number === b.number;
const isBlank = (m) => !m.name && m.number === '';

function cleanSavedMarkings(list, worn = null) {
  const out = [];
  [...(Array.isArray(list) ? list : []), ...(worn ? [worn] : [])].forEach((m) => {
    const c = cleanMarking(m);
    if (!isBlank(c) && !out.some((o) => sameMarking(o, c))) out.push(c);
  });
  return out.slice(0, MAX_SAVED_MARKINGS);
}

// points: running total; watched: ads watched in all; day and count: today's
// count for the daily limit. Rows saved before `watched` existed paid 50 each.
const EMPTY_AD = { points: 0, watched: 0, day: '', count: 0 };
export function cleanAd(ad) {
  const points = Number.isFinite(ad?.points) && ad.points > 0 ? Math.floor(ad.points) : 0;
  const watched = Number.isFinite(ad?.watched) && ad.watched > 0 ? Math.floor(ad.watched) : Math.round(points / 50);
  const day = typeof ad?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ad.day) ? ad.day : '';
  const count = day && Number.isFinite(ad?.count) ? Math.min(AD_DAILY_LIMIT, Math.max(0, Math.floor(ad.count))) : 0;
  return { points, watched, day, count };
}

// Every purchase is written down as { key: price }: an item or animal id, or
// "marking:<name>|<number>". Each thing can only be bought once, so two phones
// that bought different things offline merge by union and the points spent
// are the sum. Points spent before this ledger existed sit under BEFORE_KEY.
export const BEFORE_KEY = '_before';
const MAX_PRICE = 100000;
function cleanPurchases(p) {
  const out = {};
  if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
  Object.entries(p).forEach(([key, price]) => {
    if (key.length > 0 && key.length <= 40 && Number.isFinite(price) && price > 0) out[key] = Math.min(MAX_PRICE, Math.floor(price));
  });
  return out;
}
const sumPurchases = (p) => Object.values(p || {}).reduce((acc, v) => acc + v, 0);
function mergePurchases(a, b) {
  const out = { ...cleanPurchases(a) };
  Object.entries(cleanPurchases(b)).forEach(([key, price]) => { out[key] = Math.max(out[key] || 0, price); });
  return out;
}
export const markingKey = (m) => `marking:${m.name}|${m.number}`;
// The fields a purchase changes: the ledger and the total spent.
function addPurchase(closet, key, price) {
  const purchases = { ...cleanPurchases(closet.purchases) };
  if (price > 0) purchases[key] = Math.max(purchases[key] || 0, price);
  return { purchases, spent: Math.max((closet.spent || 0) + price, sumPurchases(purchases)) };
}

const EMPTY_CLOSET = { animal: null, owned: ['jersey_home'], equipped: { jersey: 'jersey_home', scarf: null, hat: null, cheer: null, bg: null }, marking: EMPTY_MARKING, savedMarkings: [], ad: EMPTY_AD, purchases: {}, spent: 0, updatedAt: 0 };

export function normalizeCloset(saved) {
  if (!saved || typeof saved !== 'object') return { ...EMPTY_CLOSET, equipped: { ...EMPTY_CLOSET.equipped }, marking: { ...EMPTY_MARKING }, savedMarkings: [], ad: { ...EMPTY_AD }, purchases: {} };
  const owned = Array.isArray(saved.owned) ? saved.owned.filter((x) => typeof x === 'string') : [];
  if (!owned.includes('jersey_home')) owned.unshift('jersey_home');
  const animal = typeof saved.animal === 'string' ? saved.animal : null;
  // Animals were all free before they had a price: the one in use stays theirs.
  if (animal && !owned.includes(`animal_${animal}`)) owned.push(`animal_${animal}`);
  const spent = Number.isFinite(saved.spent) && saved.spent > 0 ? saved.spent : 0;
  // A copy from before the ledger: what it had spent becomes one entry.
  let purchases = cleanPurchases(saved.purchases);
  if (Object.keys(purchases).length === 0 && spent > 0) purchases = { [BEFORE_KEY]: spent };
  return {
    animal,
    owned,
    equipped: { ...EMPTY_CLOSET.equipped, ...(saved.equipped || {}) },
    marking: cleanMarking(saved.marking),
    savedMarkings: cleanSavedMarkings(saved.savedMarkings, saved.marking),
    ad: cleanAd(saved.ad),
    purchases,
    spent: Math.max(spent, sumPurchases(purchases)),
    updatedAt: Number.isFinite(saved.updatedAt) && saved.updatedAt > 0 ? saved.updatedAt : 0,
  };
}

// Server row (characters table) to closet state.
export function closetFromRow(row) {
  if (!row || !row.user_id) return null;
  return normalizeCloset({
    animal: row.animal,
    owned: row.owned,
    equipped: row.equipped,
    marking: row.marking,
    savedMarkings: row.marking?.saved,
    ad: row.ad,
    purchases: row.purchases,
    spent: row.spent,
    updatedAt: Date.parse(row.updated_at) || 0,
  });
}

// Two copies of the closet (this phone, the server) become one: nothing
// bought is lost and the points spent are the sum of both purchase ledgers
// (each purchase counted once); the newer copy decides what is
// worn and which animal is chosen.
export function mergeCloset(a, b) {
  if (!b) return a;
  if (!a) return b;
  const newer = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
  const owned = [...new Set([...a.owned, ...b.owned])];
  const purchases = mergePurchases(a.purchases, b.purchases);
  const equipped = { ...newer.equipped };
  Object.keys(equipped).forEach((slot) => {
    if (equipped[slot] && !owned.includes(equipped[slot])) equipped[slot] = slot === 'jersey' ? 'jersey_home' : null;
  });
  return {
    animal: newer.animal || a.animal || b.animal || null,
    owned,
    equipped,
    marking: cleanMarking(newer.marking),
    savedMarkings: cleanSavedMarkings([...(newer.savedMarkings || []), ...((newer === a ? b : a).savedMarkings || [])], newer.marking),
    ad: mergeAd(a.ad, b.ad),
    purchases,
    spent: Math.max(a.spent || 0, b.spent || 0, sumPurchases(purchases)),
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0),
  };
}

// Ad rewards: total points never shrink; today's count is the later day's
// (or the larger count on the same day).
export function mergeAd(a, b) {
  const x = cleanAd(a), y = cleanAd(b);
  const day = x.day > y.day ? x.day : y.day;
  const count = x.day === y.day ? Math.max(x.count, y.count) : (x.day > y.day ? x.count : y.count);
  return { points: Math.max(x.points, y.points), watched: Math.max(x.watched, y.watched), day, count };
}

// True when both copies would save the same row.
export function sameCloset(a, b) {
  if (!a || !b) return false;
  const key = (c) => JSON.stringify([c.animal || null, [...c.owned].sort(), { ...EMPTY_CLOSET.equipped, ...c.equipped }, cleanMarking(c.marking), cleanSavedMarkings(c.savedMarkings), cleanAd(c.ad), cleanPurchases(c.purchases), c.spent]);
  return key(a) === key(b);
}

export function balanceOf(total, closet) {
  return Math.max(0, total - (closet?.spent || 0));
}

// Item state for the closet grid.
export function itemStatus(item, closet, balance, level) {
  if (closet.owned.includes(item.id)) return closet.equipped[item.slot] === item.id ? 'equipped' : 'owned';
  if (item.level && level < item.level) return 'locked';
  if (item.price > balance) return 'short';
  return 'buyable';
}

// Buying also wears the item; level rewards are free once unlocked.
export function buyItem(closet, item, balance, level) {
  const status = itemStatus(item, closet, balance, level);
  if (status !== 'buyable') return { closet, ok: false, status };
  return {
    ok: true,
    status: 'equipped',
    closet: {
      ...closet,
      ...addPurchase(closet, item.id, item.price),
      owned: [...closet.owned, item.id],
      equipped: { ...closet.equipped, [item.slot]: item.id },
      updatedAt: Date.now(),
    },
  };
}

export const isSavedMarking = (closet, marking) => {
  const m = cleanMarking(marking);
  return (closet.savedMarkings || []).some((o) => sameMarking(o, m));
};

// Price of the next new marking. Someone who paid for the old one-off unlock
// and never saved a marking gets their first one free.
export const markingPrice = (closet) =>
  (closet.owned || []).includes(MARKING.id) && !(closet.savedMarkings || []).length ? 0 : MARKING.price;

// 확인 on a typed marking. A new one costs MARKING.price and is kept; one
// already paid for is just worn. reason: 'blank' | 'short' when not done.
export function registerMarking(closet, marking, balance) {
  const m = cleanMarking(marking);
  if (isBlank(m)) return { ok: false, reason: 'blank', closet };
  const rest = (closet.savedMarkings || []).filter((o) => !sameMarking(o, m));
  if (isSavedMarking(closet, m)) {
    return { ok: true, paid: 0, closet: { ...closet, marking: m, savedMarkings: cleanSavedMarkings([m, ...rest]), updatedAt: Date.now() } };
  }
  const price = markingPrice(closet);
  if (!(balance >= price)) return { ok: false, reason: 'short', closet };
  return {
    ok: true,
    paid: price,
    closet: { ...closet, ...addPurchase(closet, markingKey(m), price), marking: m, savedMarkings: cleanSavedMarkings([m, ...rest]), updatedAt: Date.now() },
  };
}

// Wear a paid marking again, or take it off (blank). Unpaid ones are refused.
export function setMarking(closet, marking) {
  const m = cleanMarking(marking);
  if (!isBlank(m) && !isSavedMarking(closet, m)) return closet;
  return { ...closet, marking: m, updatedAt: Date.now() };
}

export const isWornMarking = (closet, marking) => sameMarking(cleanMarking(closet.marking), cleanMarking(marking));

// Rewarded ads left today.
export function adsLeft(closet, today) {
  const ad = cleanAd(closet?.ad);
  return ad.day === today ? Math.max(0, AD_DAILY_LIMIT - ad.count) : AD_DAILY_LIMIT;
}

// Points for one ad: min..max in steps (30, 40, ... 100). `rand` is in [0, 1).
export function adRewardAmount(rand = Math.random()) {
  const { min, max, step } = AD_REWARD;
  const steps = Math.floor((max - min) / step) + 1;
  const r = Number.isFinite(rand) ? Math.min(Math.max(rand, 0), 0.999999) : 0;
  return min + Math.floor(r * steps) * step;
}

// One ad watched to the end; `amount` is what it paid.
export function claimAd(closet, today, rand = Math.random()) {
  if (adsLeft(closet, today) <= 0) return { closet, ok: false, amount: 0 };
  const ad = cleanAd(closet.ad);
  const count = ad.day === today ? ad.count + 1 : 1;
  const amount = adRewardAmount(rand);
  return { ok: true, amount, closet: { ...closet, ad: { points: ad.points + amount, watched: ad.watched + 1, day: today, count }, updatedAt: Date.now() } };
}

// Tapping a worn scarf/hat/background takes it off; the jersey always stays.
export function toggleEquip(closet, item) {
  if (!closet.owned.includes(item.id)) return closet;
  const worn = closet.equipped[item.slot] === item.id;
  if (worn && item.slot === 'jersey') return closet;
  return { ...closet, equipped: { ...closet.equipped, [item.slot]: worn ? null : item.id }, updatedAt: Date.now() };
}

// Drawing options for characterSvg from the closet state.
export function lookFor(closet, catalog, myTeam) {
  const byId = Object.fromEntries(catalog.map((i) => [i.id, i]));
  const eq = closet.equipped;
  const jersey = (byId[eq.jersey] || byId.jersey_home).jersey;
  const hatItem = eq.hat && byId[eq.hat];
  const cheerItem = eq.cheer && byId[eq.cheer];
  const marking = isSavedMarking(closet, closet.marking) ? cleanMarking(closet.marking) : EMPTY_MARKING;
  return {
    animal: closet.animal || defaultAnimal(myTeam),
    jersey,
    scarf: eq.scarf && byId[eq.scarf] ? byId[eq.scarf].colors : null,
    hat: hatItem ? hatItem.colors : null,
    hatStyle: hatItem?.style || 'beanie',
    cheer: cheerItem ? { type: cheerItem.cheer, colors: cheerItem.colors } : null,
    marking,
    bg: eq.bg && byId[eq.bg] ? byId[eq.bg].bg : null,
  };
}

/* ---------- speech ---------- */

// One line per animal and mood, in each animal's voice.
const LINES = {
  tiger: { idle: '첫 직관 가 보자! 내가 앞장선다!', win: '이겼다! 다음 경기도 간다!', draw: '비겼어… 다음엔 꼭 이긴다!', lose: '분하다… 다음 경기 복수전이다!' },
  eagle: { idle: '경기장에서 보자고.', win: '역시, 예상대로지.', draw: '뭐, 나쁘지 않았어.', lose: '…오늘은 운이 없었을 뿐.' },
  seal: { idle: '직관 가면 핫도그 먹자~', win: '이긴 날 핫도그가 제일 맛있어~', draw: '비겼으니까 간식은 반만…', lose: '속상할 땐 핫도그 하나 더…' },
  magpie: { idle: '응원 준비 끝! 목 풀어 둬!', win: '승리의 함성 한 번 더!', draw: '목소리가 조금 모자랐나!', lose: '괜찮아! 다음엔 더 크게 응원하자!' },
  squirrel: { idle: '첫 기록을 남겨 볼까?', win: '오늘 승리, 꼼꼼히 적어 뒀어!', draw: '무승부도 소중한 기록이야.', lose: '패배도 기록해 둬야 다음에 이기지.' },
  dragon: { idle: '심심해~ 경기장 가자!', win: '메롱~ 우리가 이겼지롱!', draw: '에이, 비겼잖아~', lose: '흥! 다음엔 안 봐준다!' },
  bear: { idle: '골문은 내가 지킬게. 든든하게 가자.', win: '무실점! 오늘 잘 막았다!', draw: '한 골은 아쉽지만… 잘 버텼어.', lose: '내가 더 막았어야 했는데… 미안해.' },
  hedgehog: { idle: '저… 같이 직관 가도 돼요?', win: '이겼어요…! 사과 먹으면서 축하해요!', draw: '비겼네요… 그래도 재밌었어요.', lose: '흑… 안 볼래요… 아니, 다음에도 갈래요.' },
  leopard: { idle: '경기장까지 누가 먼저 가나 시합!', win: '측면 돌파 성공! 오늘 최고였지?', draw: '한 발만 더 빨랐으면 됐는데!', lose: '공이 바람 빠진 것 같은 기분이야…' },
};

export function speechFor(animal, mood, rain) {
  if (rain) return '요즘 계속 졌어… 그래도 또 갈 거야.';
  return (LINES[animal] || LINES.tiger)[mood] || LINES.tiger.idle;
}
