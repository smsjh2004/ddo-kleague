import { storage } from './storage';
import { withTimeout } from './async';
import { SITE_URL } from '../constants/site';
import bundled from '../docs/schedule.json';

const SCHEDULE_URL = `${SITE_URL}/schedule.json`;
const KEY = 'kleague_schedule';

export const BUNDLED_SCHEDULE = bundled;
export const readSchedule = () => storage.getItem(KEY, null);
export const saveSchedule = (file) => storage.setItem(KEY, file);

// null when the page can't be reached.
export async function fetchSchedule() {
  try {
    return await withTimeout(fetch(SCHEDULE_URL).then((r) => (r.ok ? r.json() : null)), 10000);
  } catch {
    return null;
  }
}
