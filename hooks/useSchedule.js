import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchSchedule, readSchedule, saveSchedule, BUNDLED_SCHEDULE } from '../utils/schedule';
import { newerFile } from '../utils/scheduleFile';

const RECHECK_MS = 10 * 60 * 1000;

// Every game, from the newest schedule at hand: the one in the app, the one
// saved last time, or the one on ddojik.com. Looks again when the app comes back.
export default function useSchedule() {
  const [file, setFile] = useState(BUNDLED_SCHEDULE);

  useEffect(() => {
    let cancelled = false;
    let newest = BUNDLED_SCHEDULE;
    let checkedAt = 0;
    const offer = (other) => {
      const next = newerFile(newest, other);
      if (cancelled || next === newest) return false;
      newest = next;
      setFile(next);
      return true;
    };
    async function refresh() {
      if (Date.now() - checkedAt < RECHECK_MS) return;
      checkedAt = Date.now();
      const fetched = await fetchSchedule();
      if (!fetched) checkedAt = 0; // offline: look again next time
      else if (offer(fetched)) await saveSchedule(fetched);
    }
    void readSchedule().then(offer).then(refresh);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => { cancelled = true; sub.remove(); };
  }, []);

  return file.games;
}
