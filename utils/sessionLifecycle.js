import { withTimeout } from './async.js';

// The server could not be reached. A rejected token is not this: the SDK
// reports that as a definite sign-out.
const isUnreachable = (error) => error?.code === 'TIMEOUT' || error?.name === 'AuthRetryableFetchError';

const noCache = { load: async () => null, save: async () => {}, clear: async () => {} };

export function createSessionController({
  auth,
  loadProfile,
  readInitialUrl = async () => null,
  consumeCallback = async () => null,
  onChange = () => {},
  timeoutMs = 15000,
  // The last signed-in { userId, profile }, so the app can open offline.
  cache = noCache,
  // How long to wait for the session when there is a cache to fall back on.
  cachedTimeoutMs = 5000,
}) {
  let state = { status: 'restoring', session: null, profile: null, error: null };
  let stopped = false;
  let generation = 0;
  let eventVersion = 0;
  let subscription;
  let profileAbort;
  const timers = new Set();

  const publish = (next) => {
    if (stopped) return;
    state = { ...state, ...next };
    onChange(state);
  };
  const invalidate = () => {
    generation++;
    profileAbort?.abort();
  };

  const readCache = () => withTimeout(cache.load(), 3000).catch(() => null);
  const writeCache = (operation) => { Promise.resolve().then(operation).catch(() => {}); };
  const remember = (userId, profile) => writeCache(() => (profile ? cache.save({ userId, profile }) : cache.clear()));

  // Brings a profile shown from the cache up to date. Failure keeps the cache.
  async function refreshProfile(userId) {
    const run = generation;
    try {
      const profile = await withTimeout(loadProfile(userId, new AbortController().signal), timeoutMs);
      if (run !== generation || stopped || state.session?.user?.id !== userId) return;
      publish({ profile });
      remember(userId, profile);
    } catch { /* Still unreachable. */ }
  }

  async function acceptSession(nextSession) {
    if (stopped) return;
    const sameUser = nextSession?.user?.id && state.session?.user?.id === nextSession.user.id;
    if (sameUser && ['profile', 'ready'].includes(state.status)) {
      const reconnected = state.session.offline && !nextSession.offline;
      publish({ session: nextSession });
      if (reconnected) void refreshProfile(nextSession.user.id);
      return;
    }
    invalidate();
    if (!nextSession?.user?.id) {
      writeCache(() => cache.clear());
      publish({ status: 'signedOut', session: null, profile: null, error: null });
      return;
    }
    const run = generation;
    const version = eventVersion;
    profileAbort = new AbortController();
    const signal = profileAbort.signal;
    publish({ status: 'profile', session: nextSession, profile: null, error: null });
    const cached = await readCache();
    if (run !== generation || stopped || version !== eventVersion) return;
    if (cached?.userId === nextSession.user.id && cached.profile) {
      publish({ status: 'ready', profile: cached.profile });
      if (!state.session.offline) void refreshProfile(nextSession.user.id);
      return;
    }
    try {
      const profile = await withTimeout(loadProfile(nextSession.user.id, signal), timeoutMs);
      if (run !== generation || stopped || version !== eventVersion) return;
      publish({ status: 'ready', profile });
      remember(nextSession.user.id, profile);
    } catch (error) {
      if (run !== generation || stopped || version !== eventVersion) return;
      publish({ status: 'error', error });
    } finally {
      if (run === generation) profileAbort?.abort();
    }
  }

  async function restore() {
    invalidate();
    const run = generation;
    const version = eventVersion;
    publish({ status: 'restoring', error: null });
    if (!auth) {
      await acceptSession(null);
      return;
    }
    const fallback = await readCache();
    if (run !== generation || stopped || version !== eventVersion) return;
    try {
      const restored = await withTimeout((async () => {
        const { data, error } = await auth.getSession();
        if (error) throw error;
        if (data?.session) return data.session;
        // An Android launch intent can retain an old OAuth URL after refresh.
        // Never replay it over an already-restored session.
        const url = await readInitialUrl();
        if (run !== generation || stopped || version !== eventVersion) return null;
        return url ? await consumeCallback(url) : null;
      })(), fallback ? Math.min(timeoutMs, cachedTimeoutMs) : timeoutMs);
      if (run !== generation || stopped || version !== eventVersion) return;
      await acceptSession(restored);
    } catch (error) {
      if (run !== generation || stopped || version !== eventVersion) return;
      // Offline with a known user: open with what is on the device. The SDK
      // keeps retrying the token and reports the real session when it can.
      if (fallback?.userId && fallback.profile && isUnreachable(error)) {
        await acceptSession({ user: { id: fallback.userId }, offline: true });
        return;
      }
      invalidate();
      publish({ status: 'error', error });
    }
  }

  return {
    getState: () => state,
    async start() {
      if (auth && !subscription) {
        subscription = auth.onAuthStateChange((event, nextSession) => {
          if (stopped || event === 'INITIAL_SESSION') return;
          // Keep SDK notifications synchronous; run any queries in a later task.
          // Same-user refreshes do not supersede a profile already being loaded.
          const sameUser = nextSession?.user?.id && nextSession.user.id === state.session?.user?.id;
          if (!sameUser || !['profile', 'ready'].includes(state.status)) eventVersion++;
          const version = eventVersion;
          const timer = setTimeout(() => {
            timers.delete(timer);
            if (!stopped && version === eventVersion) void acceptSession(nextSession);
          }, 0);
          timers.add(timer);
        }).data.subscription;
      }
      await restore();
    },
    retry: restore,
    updateProfile(profile) {
      if (!state.session?.user?.id || profile?.id !== state.session.user.id) return;
      invalidate();
      publish({ status: 'ready', profile, error: null });
      remember(profile.id, profile);
    },
    reportError(error) {
      invalidate();
      publish({ status: 'error', error });
    },
    stop() {
      stopped = true;
      invalidate();
      subscription?.unsubscribe();
      timers.forEach(clearTimeout);
      timers.clear();
    },
  };
}
