// Development switches. Never enabled in release builds (__DEV__ is false there).
//
// USE_DUMMY_DATA: show sample 화성 FC diary logs and expenses instead of the
// account's server data, and skip every Supabase data write so nothing reaches
// the real account. Login and profile still use the real server.
export const USE_DUMMY_DATA = typeof __DEV__ !== 'undefined' && __DEV__ && true;
export const DUMMY_TEAM = '화성 FC';

// PREVIEW_SCREEN: 'login' or 'tutorial' shows that screen right away (dev only),
// so first-run screens can be checked without signing out. null = normal flow.
export const PREVIEW_SCREEN = typeof __DEV__ !== 'undefined' && __DEV__ ? null : null;
