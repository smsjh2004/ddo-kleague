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

// PREMIUM_ENABLED: off until real in-app purchase exists. While off, the
// upgrade row is hidden and a premium flag left in storage is ignored, so the
// premium limits (999 characters, 10 photos) cannot be had for free.
export const PREMIUM_ENABLED = false;
