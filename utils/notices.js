import { storage } from './storage';
import { withTimeout } from './async';
import { installedNotices } from './updateNews';
import { SITE_URL } from '../constants/site';
import bundled from '../docs/notices.json';

// docs/ is the public web page, so a pushed notice reaches every installed
// app. The copy inside the app is shown when that page can't be reached.
const NOTICES_URL = `${SITE_URL}/notices.json`;
const READ_KEY = 'kleague_notice_read';

export const BUNDLED_NOTICES = bundled;

const isNotice = (n) => n && ['id', 'date', 'title', 'body'].every((key) => typeof n[key] === 'string');

export async function loadNotices() {
  try {
    const response = await withTimeout(fetch(NOTICES_URL), 5000);
    const list = response.ok ? await response.json() : null;
    if (Array.isArray(list) && list.length > 0 && list.every(isNotice)) return installedNotices(list, bundled);
  } catch { /* Offline: the bundled notices still show. */ }
  return bundled;
}

export const hasUnread = async (list) => (await storage.getItem(READ_KEY, '')) !== list[0]?.id;
export const markNoticesRead = (list) => storage.setItem(READ_KEY, list[0]?.id || '');
