// Character points, level and closet rules. Pure functions: points are
// recomputed from the diary every time, so they need no server storage;
// only what the fan bought and wears is kept (see App.js closet state).

export const POINTS = {
  diary: 100,      // one per match (date + teams), match day must have come
  detail: 30,      // the entry has a photo or a written review
  newStadium: 100, // first visit to a stadium
  achievement: 50, // each unlocked achievement
};

// 직관 경험치(=counted diary entries) needed for each level.
export const LEVELS = [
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
};

export const ANIMALS = [
  { key: 'tiger', name: '호랑이', persona: '열혈 주장' },
  { key: 'eagle', name: '독수리', persona: '쿨한 에이스' },
  { key: 'seal', name: '물범', persona: '느긋한 먹보' },
  { key: 'magpie', name: '까치', persona: '응원단장' },
  { key: 'squirrel', name: '다람쥐', persona: '기록왕' },
  { key: 'dragon', name: '용', persona: '장난꾸러기' },
];

export function defaultAnimal(myTeam) {
  return TEAM_ANIMAL[(myTeam || '').trim()] || 'tiger';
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

export function earnings(logs, today, unlockedAchievements = 0) {
  const counted = countedLogs(logs, today);
  const stadiums = new Set(counted.map((l) => (l.stadium || '').trim()).filter(Boolean));
  const details = counted.filter(hasDetail).length;
  const rows = [
    { key: 'diary', label: '직관일지 등록', count: counted.length, amount: counted.length * POINTS.diary },
    { key: 'detail', label: '사진·소감 작성', count: details, amount: details * POINTS.detail },
    { key: 'newStadium', label: '새 구장 첫 방문', count: stadiums.size, amount: stadiums.size * POINTS.newStadium },
    { key: 'achievement', label: '업적 달성', count: unlockedAchievements, amount: unlockedAchievements * POINTS.achievement },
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
  const outcomes = counted.map((l) => outcomeOf(l, myTeam));
  const last = outcomes[outcomes.length - 1];
  const tail = outcomes.slice(-3);
  const rain = tail.length === 3 && tail.every((o) => o === '패');
  const mood = last === '승' ? 'win' : last === '패' ? 'lose' : 'draw';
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
  { key: 'scarf', label: '머플러' },
  { key: 'hat', label: '모자' },
  { key: 'cheer', label: '응원도구' },
  { key: 'bg', label: '배경' },
];

// 최애 마킹: bought once, then the name and number can be changed freely.
export const MARKING = { id: 'marking', name: '최애 마킹', price: 300 };
export const EMPTY_MARKING = { name: '', number: '' };

export function cleanMarking(m) {
  const name = String(m?.name ?? '').replace(/[\u0000-\u001f<>&"]/g, '').trim().slice(0, 6);
  const digits = String(m?.number ?? '').replace(/\D/g, '').slice(0, 4);
  return { name, number: digits === '' ? '' : String(Number(digits)).slice(0, 2) };
}

export const EMPTY_CLOSET = { animal: null, owned: ['jersey_home'], equipped: { jersey: 'jersey_home', scarf: null, hat: null, cheer: null, bg: null }, marking: EMPTY_MARKING, spent: 0, updatedAt: 0 };

export function normalizeCloset(saved) {
  if (!saved || typeof saved !== 'object') return { ...EMPTY_CLOSET, equipped: { ...EMPTY_CLOSET.equipped }, marking: { ...EMPTY_MARKING } };
  const owned = Array.isArray(saved.owned) ? saved.owned.filter((x) => typeof x === 'string') : [];
  if (!owned.includes('jersey_home')) owned.unshift('jersey_home');
  return {
    animal: typeof saved.animal === 'string' ? saved.animal : null,
    owned,
    equipped: { ...EMPTY_CLOSET.equipped, ...(saved.equipped || {}) },
    marking: cleanMarking(saved.marking),
    spent: Number.isFinite(saved.spent) && saved.spent > 0 ? saved.spent : 0,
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
    spent: row.spent,
    updatedAt: Date.parse(row.updated_at) || 0,
  });
}

// Two copies of the closet (this phone, the server) become one: nothing
// bought is lost and spent points never shrink; the newer copy decides what is
// worn and which animal is chosen.
export function mergeCloset(a, b) {
  if (!b) return a;
  if (!a) return b;
  const newer = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
  const owned = [...new Set([...a.owned, ...b.owned])];
  const equipped = { ...newer.equipped };
  Object.keys(equipped).forEach((slot) => {
    if (equipped[slot] && !owned.includes(equipped[slot])) equipped[slot] = slot === 'jersey' ? 'jersey_home' : null;
  });
  return {
    animal: newer.animal || a.animal || b.animal || null,
    owned,
    equipped,
    marking: cleanMarking(newer.marking),
    spent: Math.max(a.spent || 0, b.spent || 0),
    updatedAt: Math.max(a.updatedAt || 0, b.updatedAt || 0),
  };
}

// True when both copies would save the same row.
export function sameCloset(a, b) {
  if (!a || !b) return false;
  const key = (c) => JSON.stringify([c.animal || null, [...c.owned].sort(), { ...EMPTY_CLOSET.equipped, ...c.equipped }, cleanMarking(c.marking), c.spent]);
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
      owned: [...closet.owned, item.id],
      equipped: { ...closet.equipped, [item.slot]: item.id },
      spent: closet.spent + item.price,
      updatedAt: Date.now(),
    },
  };
}

export function buyMarking(closet, balance) {
  if (closet.owned.includes(MARKING.id) || balance < MARKING.price) return { closet, ok: false };
  return { ok: true, closet: { ...closet, owned: [...closet.owned, MARKING.id], spent: closet.spent + MARKING.price, updatedAt: Date.now() } };
}

export function setMarking(closet, marking) {
  if (!closet.owned.includes(MARKING.id)) return closet;
  return { ...closet, marking: cleanMarking(marking), updatedAt: Date.now() };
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
  const marking = closet.owned.includes(MARKING.id) ? cleanMarking(closet.marking) : EMPTY_MARKING;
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
};

export function speechFor(animal, mood, rain) {
  if (rain) return '요즘 계속 졌어… 그래도 또 갈 거야.';
  return (LINES[animal] || LINES.tiger)[mood] || LINES.tiger.idle;
}
