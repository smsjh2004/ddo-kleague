import { useEffect, useMemo, useRef, useState } from 'react';
import { storage } from '../utils/storage';
import { TEAM_COLORS } from '../constants/TeamData';
import { calculateOutcome, getAchievements } from '../utils/achievements';
import { totalBingoLines } from '../constants/stadiumBingo';
import {
  earnings, levelFor, moodFor, closetCatalog, normalizeCloset, balanceOf, lookFor,
  closetFromRow, mergeCloset, sameCloset, cleanAd,
} from '../utils/characterPoints';

export const localToday = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const teamColors = (teamName) => {
  const key = Object.keys(TEAM_COLORS).find((k) => TEAM_COLORS[k].name === teamName);
  return key ? TEAM_COLORS[key].colors : null;
};

export const unlockedCount = (logs, myTeam, goods, links) =>
  getAchievements(logs, myTeam, goods, links).filter((a) => a.unlocked).length;

// Points and level are recomputed from the diary. The closet (animal, items
// bought and worn, points spent) is kept on the phone and on the server
// (characters table) together with a snapshot of earned points and level.
// Copies are merged, never overwritten: see mergeCloset and save_character.
//
// send(op) queues a write in the outbox; applyRemote(row) takes the server
// row when App reads it (getCharacter).
export default function useCharacter({ userId, logs, myTeam, goods, goodsLogLinks, send }) {
  const [closet, setClosetState] = useState(() => normalizeCloset(null));
  const key = userId ? `kleague_closet:${userId}` : null;
  const closetRef = useRef(closet);
  const loaded = useRef(false); // this phone's copy has been read
  const synced = useRef(false); // the server's copy has been read
  const lastSent = useRef(null);
  const sendRef = useRef(send);
  sendRef.current = send;

  const today = localToday();
  const earned = useMemo(
    () => earnings(logs, today, unlockedCount(logs, myTeam, goods, goodsLogLinks), {
      goods: (goods || []).length,
      bingoLines: totalBingoLines(logs, myTeam),
      adPoints: closet.ad?.points || 0,
      adWatched: cleanAd(closet.ad).watched,
    }),
    [logs, today, myTeam, goods, goodsLogLinks, closet.ad?.points]
  );
  const level = useMemo(() => levelFor(earned.xp), [earned.xp]);
  const statsRef = useRef({ points: 0, level: 1 });
  statsRef.current = { points: earned.total, level: level.level };

  const store = (next) => {
    closetRef.current = next;
    setClosetState(next);
    if (key && loaded.current) storage.setItem(key, next).catch(() => {});
  };

  const push = () => {
    const c = closetRef.current;
    const snapshot = { ...c, ...statsRef.current };
    const sig = JSON.stringify([c.animal, [...c.owned].sort(), c.equipped, c.marking, c.savedMarkings, c.ad, c.purchases, c.spent, snapshot.points, snapshot.level]);
    if (sig === lastSent.current) return;
    lastSent.current = sig;
    sendRef.current?.({ type: 'upsertCharacter', id: 'me', item: snapshot });
  };

  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    synced.current = false;
    lastSent.current = null;
    closetRef.current = normalizeCloset(null);
    setClosetState(closetRef.current);
    if (!key) return undefined;
    storage.getItem(key, null).then((saved) => {
      if (cancelled) return;
      loaded.current = true;
      // The server copy may already be here; merge rather than replace.
      store(mergeCloset(normalizeCloset(saved), closetRef.current));
    }).catch(() => { loaded.current = true; });
    return () => { cancelled = true; };
  }, [key]);

  // A user change (buy, wear, pick an animal) is saved and sent at once.
  const setCloset = (next) => {
    store(next);
    push();
  };

  const applyRemote = (row) => {
    const remote = closetFromRow(row);
    const merged = mergeCloset(closetRef.current, remote);
    store(merged);
    synced.current = true;
    if (!remote || !sameCloset(merged, remote)) push();
  };

  // Earned points and level follow the diary; send them once the server copy
  // has been read, so a stale phone never sends before it has merged.
  useEffect(() => {
    if (synced.current) push();
  }, [earned.total, level.level]);

  const mood = useMemo(() => moodFor(logs, myTeam, today, calculateOutcome), [logs, myTeam, today]);
  const catalog = useMemo(() => closetCatalog(teamColors(myTeam)), [myTeam]);
  const look = useMemo(() => lookFor(closet, catalog, myTeam), [closet, catalog, myTeam]);
  const balance = balanceOf(earned.total, closet);

  return { closet, closetRef, setCloset, applyRemote, earned, level, mood, catalog, look, balance };
}
