// A diary keeps its companions as one joined string plus the ids of the linked
// friends. This rebuilds the edit rows from the two, in the written order, so
// saving again loses no typed name.
export function restoreCompanions(companion, friendIds, friends) {
  const names = (companion || '').split(',').map((n) => n.trim()).filter(Boolean);
  const nicknameOf = (id) => friends.find((f) => f.id === id)?.nickname;
  const rows = names.map((name) => ({ mode: 'custom', friendId: null, customText: name }));
  const link = (row, id) => Object.assign(row, { mode: 'friend', friendId: id });
  const freeRow = () => rows.find((r) => r.mode === 'custom');

  const unmatched = friendIds.filter((id) => {
    const nickname = nicknameOf(id)?.trim();
    const row = nickname && rows.find((r) => r.mode === 'custom' && r.customText === nickname);
    if (row) link(row, id);
    return !row;
  });
  // People no longer in the friend list keep the name that was written.
  // `customText` is what a friend row shows when the friend is not found.
  const gone = unmatched.filter((id) => !nicknameOf(id));
  const renamed = unmatched.filter((id) => nicknameOf(id));
  // A renamed friend takes over their old name only when no typed name could
  // be mistaken for it; otherwise every written name stays.
  const typed = rows.filter((r) => r.mode === 'custom').length - unmatched.length;
  gone.forEach((id) => { const row = freeRow(); if (row) link(row, id); });
  renamed.forEach((id) => {
    const row = typed <= 0 ? freeRow() : null;
    if (row) link(row, id);
    else rows.push({ mode: 'friend', friendId: id, customText: '' });
  });
  return rows;
}

export function companionName(row, friends) {
  if (row.mode !== 'friend') return row.customText.trim();
  return friends.find((f) => f.id === row.friendId)?.nickname || row.customText.trim();
}

const ALONE = '혼관';

// The people at one match, each once; empty when the fan went alone.
export function companionsOf(log) {
  const names = (log.companion || '').split(',').map((n) => n.trim()).filter((n) => n && n !== ALONE);
  return [...new Set(names)];
}

// Win-draw-loss with each person, and apart from them the games seen alone
// (null when there is none). outcomeOf(log) is '승', '무' or '패'.
export function companionRecords(logs, outcomeOf) {
  const byName = new Map();
  const add = (name, outcome) => {
    if (!byName.has(name)) byName.set(name, { name, wins: 0, draws: 0, losses: 0, total: 0 });
    const row = byName.get(name);
    row.total += 1;
    if (outcome === '승') row.wins += 1;
    else if (outcome === '무') row.draws += 1;
    else if (outcome === '패') row.losses += 1;
  };
  logs.forEach((log) => {
    if (log.companion === '') return; // not written down
    const people = companionsOf(log);
    (people.length > 0 ? people : [ALONE]).forEach((name) => add(name, outcomeOf(log)));
  });
  const rows = [...byName.values()].map((r) => ({ ...r, winRate: (r.wins / r.total) * 100 }));
  return {
    mates: rows.filter((r) => r.name !== ALONE).sort((a, b) => b.winRate - a.winRate || b.total - a.total),
    alone: rows.find((r) => r.name === ALONE) || null,
  };
}
