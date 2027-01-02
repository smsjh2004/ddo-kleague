import React, { useState, useEffect, useRef } from 'react';
import {
  AppState,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  StatusBar,
  Image,
  useColorScheme,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { storage } from './utils/storage';
import {
  saveProfileForSession,
  deleteProfileRemote,
  deleteAccountRemote,
  listDiaryLogs,
  listExpenses,
  listGoods,
  listGoodsLogLinks,
  sendWrite,
  removeAllPhotos,
  supabase,
  listFriends,
  getCharacter,
  ensureFriendCode,
} from './utils/api';
import { withTimeout } from './utils/async';
import { USE_DUMMY_DATA, DUMMY_TEAM, PREVIEW_SCREEN, PREMIUM_ENABLED } from './constants/devFlags';
import { buildDummyData } from './utils/dummyData';
import { createEditLog, upsertById, removeWhere } from './utils/localEdits';
import { createOutbox, applyOps } from './utils/outbox';
import { keepLocalCopy, hasLocalPhoto, clearSignedUrls } from './utils/photos';
import { showAlert } from './utils/appAlert';
import useAuthSession from './hooks/useAuthSession';
import useBack from './hooks/useBack';
import { getAchievements } from './utils/achievements';
import { showAchievementUnlock } from './utils/achievementAlert';
import { initAds } from './utils/ads';
import { setAdFree } from './utils/adFree';
import { friendsOf } from './utils/friendLog';
import AdBanner from './components/AdBanner';
import { Colors, applyAccentColor } from './constants/Colors';
import { webContentWidth } from './constants/sharedStyles';
import LoginScreen from './screens/LoginScreen';
import ConsentScreen from './screens/ConsentScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import TutorialScreen from './screens/TutorialScreen';
import CalendarScreen from './screens/CalendarScreen';
import DiaryListScreen from './screens/DiaryListScreen';
import DiaryWriteScreen from './screens/DiaryWriteScreen';
import AnalysisScreen from './screens/AnalysisScreen';
import WalletScreen from './screens/WalletScreen';
import MyPageScreen from './screens/MyPageScreen';
import AppAlertHost from './components/AppAlertHost';
import TabBar from './components/ui/TabBar';
import AchievementModal from './components/AchievementModal';
import PastGamesScreen from './screens/PastGamesScreen';
import { attendedLog } from './utils/recentMatches';
import { newId } from './utils/ids';
import StampFlip from './components/StampFlip';
import SaveStamp, { showSaveStamp } from './components/SaveStamp';
import RewardSheet, { showReward } from './components/RewardSheet';
import useSchedule from './hooks/useSchedule';
import useCharacter, { localToday } from './hooks/useCharacter';
import { hasAgreed, rememberConsent, sendConsent } from './utils/consent';
import { forgetPhoneGuides } from './utils/coachSeen';
import { askForStoreUpdate } from './utils/storeUpdate';
import { BUNDLED_NOTICES } from './utils/notices';
import { skipUpdateNews, tellUpdateNews } from './utils/updateNews';
import { askApple, HAS_APPLE_LOGIN } from './utils/appleAuth';
import { usesApple } from './utils/appleAccount';
import { earnings, earningsGained, POINTS, cleanAd } from './utils/characterPoints';
import { totalBingoLines } from './constants/stadiumBingo';
import Ionicons from '@expo/vector-icons/Ionicons';

export default function App() {
  const auth = useAuthSession();
  const { session, profile } = auth;
  const nickname = profile?.nickname || '';
  const myTeam = profile?.my_team || '';
  const avatarUrl = profile?.avatar_url || '';
  const hasProfile = !!profile;
  const [isLoading, setIsLoading] = useState(false);
  const [configReady, setConfigReady] = useState(false);
  const [configError, setConfigError] = useState(null);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [themeMode, setThemeModeState] = useState('system'); // system, light, dark
  const [customAccent, setCustomAccentState] = useState('');
  const [isPremium, setIsPremiumState] = useState(false);
  const [adFreeUntil, setAdFreeUntilState] = useState(0);
  const [activeTab, setActiveTab] = useState('schedule'); // schedule, record, analysis, wallet, mypage, past
  const [savedGames, setSavedGames] = useState(null); // { logs, points, guide } from registering until the stamps or the guide are closed
  const [pastGames, setPastGames] = useState({}); // { season, from } for the 'past' screen
  const [writeAutofill, setWriteAutofill] = useState(null);
  const [logs, setLogs] = useState([]);
  const [isWriting, setIsWriting] = useState(false);
  const isWritingRef = useRef(isWriting);
  isWritingRef.current = isWriting;
  const [expenses, setExpenses] = useState([]);
  const [focusedLogId, setFocusedLogId] = useState(null);
  const [editingLog, setEditingLog] = useState(null);
  const [editStep, setEditStep] = useState(1);
  const schedule = useSchedule();
  const [goods, setGoods] = useState([]);
  const [goodsLogLinks, setGoodsLogLinksState] = useState([]);
  const [friends, setFriends] = useState([]);
  const [pendingFriendCode, setPendingFriendCode] = useState(null);
  const [noticesRequested, setNoticesRequested] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [agreedUser, setAgreedUser] = useState(null);
  // Dev preview of a first-run screen; finishing it drops into the normal flow.
  const [previewDone, setPreviewDone] = useState(false);
  // Edits made while the server reads are still in flight, replayed over them.
  const editLog = useRef(createEditLog());
  const cacheReady = useRef(false);
  // Writes waiting for the server, kept on the device until confirmed.
  const outbox = useRef(null);

  const systemScheme = useColorScheme();
  const theme = themeMode === 'system' ? (systemScheme || 'light') : themeMode;
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const isAdFree = isPremium || adFreeUntil > Date.now();
  // During render, not in an effect: a banner in this same render asks it.
  setAdFree({ premium: isPremium, adFreeUntil });
  // Draw once more when the ad-free window ends.
  const [, setAdFreeEnded] = useState(0);
  useEffect(() => {
    const left = adFreeUntil - Date.now();
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setAdFreeEnded((n) => n + 1), left + 500);
    return () => clearTimeout(timer);
  }, [adFreeUntil]);
  // Android paints the status bar itself; match the screen so its icons stay visible.
  const statusBg = activeColors.bgApp;

  // The Kakao or Google profile photo shows up under different keys depending on how
  // Supabase normalizes it - check the common ones.
  const getLoginAvatarUrl = (currentSession) => {
    const metadata = currentSession?.user?.user_metadata || {};
    return metadata.avatar_url || metadata.picture || '';
  };

  // Preferences are independent of authentication and have their own deadline.
  useEffect(() => {
    let cancelled = false;
    setConfigReady(false);
    setConfigError(null);
    async function loadConfig() {
      try {
        const [savedThemeMode, savedAccent, savedIsPremium, savedAdFreeUntil] = await withTimeout(Promise.all([
          storage.getItem('kleague_theme_mode', 'system'),
          storage.getItem('kleague_custom_accent', ''),
          storage.getItem('kleague_is_premium', false),
          storage.getItem('kleague_adfree_until', 0),
        ]), 5000);
        if (cancelled) return;
        setThemeModeState(['system', 'light', 'dark'].includes(savedThemeMode) ? savedThemeMode : 'system');
        const accent = typeof savedAccent === 'string' ? savedAccent : '';
        setCustomAccentState(accent);
        applyAccentColor(accent);
        setIsPremiumState(PREMIUM_ENABLED && savedIsPremium === true);
        setAdFreeUntilState(Number(savedAdFreeUntil) || 0);
        setConfigReady(true);
      } catch (error) {
        if (!cancelled) setConfigError(error);
      }
    }
    void loadConfig();
    return () => { cancelled = true; };
  }, [configAttempt]);

  useEffect(() => {
    Promise.resolve().then(initAds).catch(() => {});
  }, []);

  // An agreement the server did not get yet.
  const sessionUserId = session?.user.id;
  useEffect(() => {
    if (sessionUserId && supabase) void sendConsent(supabase, sessionUserId).catch(() => {});
  }, [sessionUserId]);

  // User content is not part of the login gate. Failed reads retain that user's
  // cache; an account switch invalidates every late result from the old user.
  const readyUserId = auth.status === 'ready' && hasProfile ? session?.user.id : null;
  // Right after signing up, and for accounts from before codes were made then.
  const friendCode = profile?.friend_code;
  useEffect(() => {
    if (readyUserId && !friendCode && !USE_DUMMY_DATA) void ensureFriendCode(readyUserId).catch(() => {});
  }, [readyUserId, friendCode]);
  // Once per launch, when the main screen is up. One dialog at a time: the
  // question about a newer version waits for the next launch.
  const openNotices = () => {
    setNoticesRequested(true);
    setActiveTab('mypage');
  };
  const isNewHere = auth.status === 'signedOut';
  useEffect(() => {
    const ask = async () => {
      if (isNewHere) await skipUpdateNews(BUNDLED_NOTICES, storage);
      if (configReady && readyUserId && !(await tellUpdateNews(BUNDLED_NOTICES, storage, showAlert, openNotices))) await askForStoreUpdate();
    };
    void ask().catch(() => {});
  }, [configReady, readyUserId, isNewHere]);
  // The next login starts on the schedule, unless a friend's invite is waiting on 마이.
  useEffect(() => {
    if (isNewHere && !pendingFriendCode) setActiveTab('schedule');
  }, [isNewHere, pendingFriendCode]);
  const character = useCharacter({ userId: readyUserId, logs, myTeam, goods, goodsLogLinks, send: (op) => outbox.current?.push(op) });
  const applyCharacterRef = useRef(null);
  applyCharacterRef.current = character.applyRemote;
  useEffect(() => {
    let cancelled = false;
    const edits = createEditLog();
    editLog.current = edits;
    cacheReady.current = false;
    setLogs([]);
    setExpenses([]);
    setGoods([]);
    setGoodsLogLinksState([]);
    setFriends([]);
    setIsWriting(false);
    setEditingLog(null);
    setFocusedLogId(null);
    setWriteAutofill(null);
    outbox.current = null;
    if (!readyUserId) return;
    // Dev-only sample data; cacheReady stays false so the real cache is never touched.
    if (USE_DUMMY_DATA) {
      const dummy = buildDummyData(DUMMY_TEAM);
      setLogs(dummy.logs);
      setExpenses(dummy.expenses);
      return () => { cancelled = true; };
    }
    const queue = createOutbox({
      load: () => storage.getItem(`kleague_outbox:${readyUserId}`, []),
      save: (ops) => storage.setItem(`kleague_outbox:${readyUserId}`, ops),
      send: (op) => sendWrite(readyUserId, op),
    });
    outbox.current = queue;
    // Retry when the app comes back, and every 30s: send what is waiting, and
    // read from the server if that has not worked yet (an offline start).
    let loaded = false;
    let reading = false;
    let started = false;
    const retry = setInterval(() => void sync(), 30000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void sync();
    });
    async function backfill(rows, photosOf, toOp) {
      const found = await Promise.all(rows.map((row) => hasLocalPhoto(photosOf(row))));
      // A waiting edit is newer than the server row and uploads the photos itself.
      const waiting = new Set(queue.pending().map((op) => op.id));
      const ops = rows.filter((row, i) => found[i] && !waiting.has(row.id)).map(toOp);
      if (!cancelled && ops.length > 0) await queue.push(...ops);
    }
    async function hydrate() {
      const [cachedLogs, cachedExpenses, cachedGoods, cachedLinks] = await withTimeout(Promise.all(
        ['logs', 'expenses', 'goods', 'links'].map((name) => storage.getItem(`kleague_${name}:${readyUserId}`, [])),
      ), 5000).catch(() => [[], [], [], []]);
      await withTimeout(queue.ready, 5000).catch(() => {});
      if (cancelled) return;
      cacheReady.current = true;
      const show = (name, rows) => edits.replay(name, applyOps(name, rows, queue.pending()));
      setLogs(show('logs', Array.isArray(cachedLogs) ? cachedLogs : []));
      setExpenses(show('expenses', Array.isArray(cachedExpenses) ? cachedExpenses : []));
      setGoods(show('goods', Array.isArray(cachedGoods) ? cachedGoods : []));
      setGoodsLogLinksState(show('links', Array.isArray(cachedLinks) ? cachedLinks : []));
      started = true;
      await sync();
    }
    // Without a valid token the server answers with empty lists, which would
    // wipe the caches. Read only while signed in for real.
    async function signedIn() {
      const result = await withTimeout(supabase.auth.getSession(), 5000).catch(() => null);
      return result?.data?.session?.user.id === readyUserId;
    }
    async function sync() {
      if (!started) return;
      // Send what is waiting before reading, so the reads already include it.
      await withTimeout(queue.flush()).catch(() => {});
      if (loaded || reading || cancelled) return;
      reading = true;
      try {
        if (await signedIn()) loaded = await readAll();
      } finally {
        reading = false;
      }
    }
    async function readAll() {
      let complete = true;
      const reads = [
        ['logs', listDiaryLogs, setLogs],
        ['expenses', listExpenses, setExpenses],
        ['goods', listGoods, setGoods],
        ['links', listGoodsLogLinks, setGoodsLogLinksState],
        ['character', getCharacter, (row) => applyCharacterRef.current?.(row)],
        ['friends', listFriends, setFriends, (rows) => friendsOf(rows, readyUserId)],
      ];
      await Promise.all(reads.map(async ([name, read, apply, shape = (rows) => rows]) => {
        const before = queue.pending();
        const value = await withTimeout(read(readyUserId)).catch(() => null);
        if (value === null) complete = false;
        // Whatever is still unsent stays on top of what the server returned.
        if (!cancelled && value !== null) {
          apply(applyOps(name, edits.replay(name, applyOps(name, shape(value), before)), queue.pending()));
          // Photos saved before uploads existed are sent from the device that has them.
          if (name === 'logs') {
            await backfill(value, (log) => log.photos, (log) => ({ type: 'upsertLog', id: log.id, item: log }));
          }
          if (name === 'goods') {
            await backfill(value, (g) => g.photo_url, (g) => ({ type: 'upsertGoods', id: g.id, item: { id: g.id, name: g.name, category: g.category, photoUrl: g.photo_url } }));
          }
        }
      }));
      return complete;
    }
    void hydrate();
    return () => {
      cancelled = true;
      clearInterval(retry);
      appState.remove();
      void queue.stop();
    };
  }, [readyUserId]);

  // A friend may have accepted since the app opened: look again whenever a
  // screen that shows friends opens. A failed read keeps what is there.
  const showsFriends = activeTab === 'mypage' || isWriting;
  useEffect(() => {
    if (!readyUserId || !showsFriends || USE_DUMMY_DATA) return undefined;
    let cancelled = false;
    listFriends(readyUserId)
      .then((rows) => { if (!cancelled) setFriends(friendsOf(rows, readyUserId)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [readyUserId, showsFriends]);

  // Per-account cache. Skipped until that account's cache has been read, so the
  // reset above can never overwrite it with an empty list.
  useEffect(() => {
    if (readyUserId && cacheReady.current) void storage.setItem(`kleague_logs:${readyUserId}`, logs);
  }, [logs]);

  useEffect(() => {
    if (readyUserId && cacheReady.current) void storage.setItem(`kleague_expenses:${readyUserId}`, expenses);
  }, [expenses]);

  useBack(readyUserId && !isWriting && activeTab !== 'schedule', () => setActiveTab('schedule'));

  // No queue in dummy mode or when signed out, so nothing is sent.
  const send = (...ops) => outbox.current?.push(...ops);

  useEffect(() => {
    if (readyUserId && cacheReady.current) void storage.setItem(`kleague_goods:${readyUserId}`, goods);
  }, [goods]);

  useEffect(() => {
    if (readyUserId && cacheReady.current) void storage.setItem(`kleague_links:${readyUserId}`, goodsLogLinks);
  }, [goodsLogLinks]);

  const editList = (name, setList, change) => {
    editLog.current.add(name, change);
    setList(change);
  };

  // Autofill redirect effect
  useEffect(() => {
    if (writeAutofill && activeTab === 'record') {
      setIsWriting(true);
    }
  }, [writeAutofill, activeTab]);

  // Friend invite deep link: kleaguediary://friend/CODE (native) or
  // ?friend=CODE (web). Jumps to My Page and hands the code down so the
  // friends screen can prefill + search it.
  useEffect(() => {
    const handleUrl = (url) => {
      if (!url) return;
      const match = url.match(/friend[/=]([A-Z0-9]{4,12})/i);
      if (!match) return;
      setPendingFriendCode(match[1].toUpperCase());
      const openInvite = () => {
        setIsWriting(false);
        setEditingLog(null);
        setWriteAutofill(null);
        setActiveTab('mypage');
      };
      if (!isWritingRef.current) {
        openInvite();
        return;
      }
      // The code stays pending, so the invite opens on the next visit to 마이.
      showAlert('작성을 그만두고 초대를 볼까요?', '지금까지 입력한 내용은 저장되지 않아요.', [
        { text: '계속 쓰기', style: 'cancel' },
        { text: '나가기', style: 'destructive', onPress: openInvite },
      ]);
    };
    Linking.getInitialURL().then(handleUrl).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => sub.remove();
  }, []);

  const loadError = configError || auth.error;
  const showLoadError = () => {
    if (!loadError) return;
    const retry = configError ? () => setConfigAttempt((value) => value + 1) : auth.retry;
    showAlert('불러오지 못했어요', loadError.message || '잠시 후 다시 시도해 주세요.', [
      ...(configError ? [] : [{ text: '로그인 화면으로', style: 'cancel', onPress: auth.reset }]),
      { text: '다시 시도', onPress: retry },
    ]);
  };
  // Runs after AppAlertHost has registered its listener (child effects first).
  useEffect(() => {
    if (loadError) {
      // eslint-disable-next-line no-console -- an offline start is expected, so it is not a crash report
      console.warn('[startup]', loadError.code || '', loadError.message);
      showLoadError();
    }
  }, [loadError]);

  const handleAgree = async () => {
    await rememberConsent(sessionUserId);
    setAgreedUser(sessionUserId);
    void sendConsent(supabase, sessionUserId).catch(() => {});
  };

  // Logging in already made an account with an email. Nothing else is in it
  // before sign-up, so refusing the terms removes it.
  const handleDecline = async () => {
    setIsLoading(true);
    try {
      await withTimeout(deleteAccountRemote()).catch(() => {});
      await auth.reset();
    } finally {
      setIsLoading(false);
    }
  };

  const handleOnboardingComplete = async (selections) => {
    if (!session) return;
    setIsLoading(true);
    try {
      const chosenAvatarUrl = selections.avatar || getLoginAvatarUrl(session);
      const savedProfile = await withTimeout(saveProfileForSession(session.user.id, { ...selections, avatarUrl: chosenAvatarUrl }));
      await forgetPhoneGuides(storage);
      auth.updateProfile(savedProfile);
      setShowTutorial(true);
    } catch {
      showAlert('프로필을 저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveLog = async (draft, integratedExpenses = [], selectedGoodsIds = []) => {
    const photos = await Promise.all((draft.photos || []).map(keepLocalCopy));
    const newLog = { ...draft, photos, photo: photos[0] || null };
    const exists = logs.some((l) => l.id === newLog.id);
    let nextLogs;
    if (exists) {
      nextLogs = logs.map((l) => l.id === newLog.id ? newLog : l);
    } else {
      nextLogs = [newLog, ...logs];
    }

    // Diff achievements before/after so only genuinely new unlocks alert -
    // getAchievements is a pure recompute over the full log list, not stored state.
    const prevUnlocked = new Set(getAchievements(logs, myTeam, goods, goodsLogLinks).filter((a) => a.unlocked).map((a) => a.id));
    const newlyUnlocked = getAchievements(nextLogs, myTeam, goods, goodsLogLinks).filter((a) => a.unlocked && !prevUnlocked.has(a.id));

    editList('logs', setLogs, upsertById(newLog));

    const removedExpenseIds = expenses
      .filter((e) => e.matchId === newLog.id && !integratedExpenses.some((ie) => ie.id === e.id))
      .map((e) => e.id);
    editList('expenses', setExpenses, (rows) => [...integratedExpenses, ...rows.filter((e) => e.matchId !== newLog.id)]);
    editList('links', setGoodsLogLinksState, (rows) => [
      ...rows.filter((l) => l.diary_log_id !== newLog.id),
      ...selectedGoodsIds.map((goodsId) => ({ goods_id: goodsId, diary_log_id: newLog.id })),
    ]);

    setIsWriting(false);
    setEditingLog(null);

    send(
      { type: 'upsertLog', id: newLog.id, item: newLog },
      ...integratedExpenses.map((exp) => ({ type: 'upsertExpense', id: exp.id, item: exp })),
      ...removedExpenseIds.map((id) => ({ type: 'deleteExpense', id })),
      { type: 'logLinks', id: newLog.id, goodsIds: selectedGoodsIds },
    );

    // Points are recomputed from the diary. The stamp shows what this save added,
    // then the achievement popups follow.
    const today = localToday();
    const extra = (list) => ({ goods: goods.length, bingoLines: totalBingoLines(list, myTeam), adPoints: character.closet.ad?.points || 0, adWatched: cleanAd(character.closet.ad).watched });
    const before = earnings(logs, today, prevUnlocked.size, extra(logs));
    const after = earnings(nextLogs, today, prevUnlocked.size + newlyUnlocked.length, extra(nextLogs));
    const points = earningsGained(before, after).total;
    const unlock = () => showAchievementUnlock(newlyUnlocked);
    if (exists) unlock();
    else showSaveStamp(newLog, points, unlock);
  };

  const openPastGames = (from, season) => {
    setPastGames({ season, from });
    setActiveTab('past');
  };

  // Several games the fan went to, saved at once, their tickets stamped one after another.
  const handleSavePastGames = (matches) => {
    const added = matches.map((m) => attendedLog(m, newId()));
    const nextLogs = [...added, ...logs];
    const unlockedIn = (list) => getAchievements(list, myTeam, goods, goodsLogLinks).filter((a) => a.unlocked).length;
    const today = localToday();
    const gained = (list) => earnings(list, today, unlockedIn(list), { goods: goods.length, bingoLines: totalBingoLines(list, myTeam), adPoints: character.closet.ad?.points || 0, adWatched: cleanAd(character.closet.ad).watched });
    const gain = earningsGained(gained(logs), gained(nextLogs));
    editList('logs', setLogs, (rows) => [...added, ...rows]);
    send(...added.map((log) => ({ type: 'upsertLog', id: log.id, item: log })));
    setSavedGames({ logs: added, points: gain.total, guide: false });
  };

  // The diary list opens after the stamps: loading it behind them makes them stutter.
  const closeStamps = (guide) => {
    setActiveTab('record');
    setSavedGames((now) => (guide && now ? { ...now, guide: true } : null));
  };

  const handleDeleteLog = async (logId) => {
    editList('logs', setLogs, removeWhere((l) => l.id === logId));
    // Also clean up any expenses associated with this log
    editList('expenses', setExpenses, removeWhere((e) => e.matchId === logId));
    // Deleting the diary_logs row cascades to its expenses server-side (see supabase/schema.sql)
    send({ type: 'deleteLog', id: logId });
  };

  const handleSaveExpense = async (savedExpense) => {
    editList('expenses', setExpenses, upsertById(savedExpense));
    send({ type: 'upsertExpense', id: savedExpense.id, item: savedExpense });
  };

  const handleDeleteExpense = async (expenseId) => {
    editList('expenses', setExpenses, removeWhere((e) => e.id === expenseId));
    send({ type: 'deleteExpense', id: expenseId });
  };

  const handleSaveSettings = async (selections) => {
    if (!session) return;
    try {
      const savedProfile = await withTimeout(saveProfileForSession(session.user.id, { ...selections, avatarUrl: selections.avatar }));
      auth.updateProfile(savedProfile);
    } catch {
      showAlert('프로필을 저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
    }
  };

  // linkedLogIds is only ever passed on create (as []) - editing an existing
  // goods item leaves its match links untouched, since those are now only
  // managed from the diary write flow (see handleSaveLog).
  const handleSaveGoodsItem = async (draft, linkedLogIds) => {
    const goodsItem = { ...draft, photoUrl: draft.photoUrl ? await keepLocalCopy(draft.photoUrl) : draft.photoUrl };
    const isNewGoods = !goods.some((g) => g.id === goodsItem.id);
    const unlockedWith = (goodsList, links) => getAchievements(logs, myTeam, goodsList, links).filter((a) => a.unlocked);
    const nextLinks = linkedLogIds === undefined ? goodsLogLinks : [
      ...goodsLogLinks.filter((l) => l.goods_id !== goodsItem.id),
      ...linkedLogIds.map((logId) => ({ goods_id: goodsItem.id, diary_log_id: logId })),
    ];
    const before = new Set(unlockedWith(goods, goodsLogLinks).map((a) => a.id));
    const newlyUnlocked = isNewGoods
      ? unlockedWith([{ id: goodsItem.id }, ...goods], nextLinks).filter((a) => !before.has(a.id))
      : [];
    editList('goods', setGoods, (rows) => rows.some((g) => g.id === goodsItem.id)
      ? rows.map((g) => (g.id === goodsItem.id ? { ...g, name: goodsItem.name, category: goodsItem.category, photo_url: goodsItem.photoUrl } : g))
      : [{ id: goodsItem.id, name: goodsItem.name, category: goodsItem.category, photo_url: goodsItem.photoUrl }, ...rows]);

    if (linkedLogIds !== undefined) {
      editList('links', setGoodsLogLinksState, (rows) => [
        ...rows.filter((l) => l.goods_id !== goodsItem.id),
        ...linkedLogIds.map((logId) => ({ goods_id: goodsItem.id, diary_log_id: logId })),
      ]);
    }

    await send(
      { type: 'upsertGoods', id: goodsItem.id, item: goodsItem },
      ...(linkedLogIds !== undefined ? [{ type: 'goodsLinks', id: goodsItem.id, logIds: linkedLogIds }] : []),
    );
    // Points come from the number of goods (see earnings), so only a new item adds some.
    if (isNewGoods) {
      const rows = [{ key: 'goods', label: '굿즈 등록', count: 1, amount: POINTS.goods }];
      if (newlyUnlocked.length > 0) {
        rows.push({ key: 'achievement', label: '업적 달성', count: newlyUnlocked.length, amount: newlyUnlocked.length * POINTS.achievement });
      }
      showReward({
        gain: { rows, total: rows.reduce((sum, r) => sum + r.amount, 0) },
        look: character.look,
        mood: 'win',
        title: '굿즈 등록 완료!',
        subtitle: goodsItem.name || '',
        then: () => showAchievementUnlock(newlyUnlocked),
      });
    }
  };

  const handleDeleteGoodsItem = async (goodsId) => {
    editList('goods', setGoods, removeWhere((g) => g.id === goodsId));
    editList('links', setGoodsLogLinksState, removeWhere((l) => l.goods_id === goodsId));
    await send({ type: 'deleteGoods', id: goodsId });
  };

  const setThemeMode = async (mode) => {
    setThemeModeState(mode);
    await storage.setItem('kleague_theme_mode', mode);
  };

  const toggleTheme = () => {
    setThemeMode(theme === 'light' ? 'dark' : 'light');
  };

  const setCustomAccent = async (hex) => {
    applyAccentColor(hex);
    setCustomAccentState(hex);
    await storage.setItem('kleague_custom_accent', hex);
  };

  // Local-only stand-in until real in-app purchase is wired up - lets premium
  // gated limits (diary length, photo count) be tested/toggled today.
  const setIsPremium = async (value) => {
    setIsPremiumState(value);
    await storage.setItem('kleague_is_premium', value);
  };

  const setAdFreeUntil = async (value) => {
    setAdFreeUntilState(value);
    await storage.setItem('kleague_adfree_until', value);
  };

  // Entitlements belong to the account that earned them, not to the device.
  // Signed photo URLs work without a login, so they leave with the account too.
  const clearEntitlements = () => Promise.all([setIsPremium(false), setAdFreeUntil(0), clearSignedUrls()]);

  const handleLogout = async () => {
    setShowTutorial(false);
    await clearEntitlements();
    await auth.reset();
  };

  // Full account purge: the delete-account Edge Function removes the
  // auth.users row, and profiles/diary_logs/expenses/goods all cascade off it
  // (see supabase/schema.sql). If that call fails - function not deployed yet,
  // no network - fall back to deleting the profile row, which still wipes
  // every piece of user data the client can reach.
  const handleWithdraw = async () => {
    let appleCode;
    if (usesApple(session?.user)) {
      // Apple asks the fan to confirm; closing its sheet keeps the account.
      // Any other failure must not stop the account from being deleted.
      try {
        const credential = await askApple();
        if (HAS_APPLE_LOGIN && !credential) return;
        appleCode = credential?.authorizationCode;
      } catch (error) {
        reportError(error, { source: 'apple confirm' });
      }
    }
    setIsLoading(true);
    try {
      if (session) {
        // The server function removes the photos and then the account. Only if
        // it is unreachable does the app clean up itself, photos first (they
        // need the session), and a failure stops here with the account intact.
        const purged = await withTimeout(deleteAccountRemote(appleCode));
        if (!purged) {
          await withTimeout(removeAllPhotos(session.user.id));
          if (!(await withTimeout(deleteProfileRemote(session.user.id)))) throw new Error('profile delete failed');
        }
      }
      setShowTutorial(false);
      const userId = session?.user.id;
      // Taken before reset(), which drops the ref.
      const queue = outbox.current;
      await auth.reset();
      await clearEntitlements();
      // A deleted account leaves no diary or expense copies on this device,
      // including the pre-account shared cache.
      cacheReady.current = false;
      await queue?.stop();
      await Promise.all(['kleague_logs', 'kleague_expenses', 'kleague_goods', 'kleague_links', 'kleague_outbox', 'kleague_closet', 'kleague_sent_names', 'kleague_bingo_stamped', 'kleague_coach_seen', 'kleague_consent_pending']
        .flatMap((key) => (userId ? [key, `${key}:${userId}`] : [key]))
        .map((key) => storage.removeItem(key)));
    } catch {
      showAlert('요청을 처리하지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  if (PREVIEW_SCREEN === 'login') return <LoginScreen theme={theme} />;
  if (PREVIEW_SCREEN === 'tutorial' && !previewDone) return <TutorialScreen theme={theme} onFinish={() => setPreviewDone(true)} />;

  if (!configReady || isLoading || ['restoring', 'profile', 'error'].includes(auth.status)) {
    return (
      <>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
        <TouchableOpacity
          style={[styles.loadingCenter, { backgroundColor: activeColors.bgBody }]}
          activeOpacity={1}
          disabled={!loadError}
          onPress={showLoadError}
        >
          {loadError
            ? <Text style={{ color: activeColors.textBody }}>화면을 눌러 다시 시도해 주세요.</Text>
            : <ActivityIndicator size="large" color={activeColors.brandNavy} />}
        </TouchableOpacity>
        <AppAlertHost theme={theme} />
      </>
    );
  }

  // Not logged in yet - show Kakao login
  if (!session) {
    return (
      <>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
        <LoginScreen theme={theme} />
        <AppAlertHost theme={theme} />
      </>
    );
  }

  // A new account agrees to the terms first; one with a profile already has.
  if (!hasProfile && agreedUser !== sessionUserId && !hasAgreed(session.user)) {
    return (
      <>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
        <ConsentScreen theme={theme} onAgree={handleAgree} onDecline={handleDecline} />
        <AppAlertHost theme={theme} />
      </>
    );
  }

  // Logged in but hasn't picked a team/nickname yet
  if (!hasProfile) {
    return (
      <>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
        <OnboardingScreen
          theme={theme}
          onComplete={handleOnboardingComplete}
          defaultAvatarUrl={getLoginAvatarUrl(session)}
        />
        <AppAlertHost theme={theme} />
      </>
    );
  }

  // First-time signup only - a short swipeable walkthrough of core features
  // before landing in the main app shell.
  if (showTutorial) {
    return (
      <>
        <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
        <TutorialScreen theme={theme} onFinish={() => setShowTutorial(false)} />
        <AppAlertHost theme={theme} />
      </>
    );
  }

  // Render main app layout with tabs mock shell
  const getTabTitle = () => {
    switch (activeTab) {
      case 'schedule': return '경기 일정';
      case 'record': return '직관 일지';
      case 'analysis': return '직관 분석';
      case 'wallet': return '나의 지출';
      case 'mypage': return '마이페이지';
      default: return '또직관';
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: activeColors.bgApp }]}>
      <StatusBar barStyle={theme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={statusBg} />
      
      {/* Dynamic Header (hidden on My Page so its own navy card sits at the very top) */}
      {activeTab !== 'mypage' && activeTab !== 'past' && (
        <View style={[styles.header, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
          <Text style={[styles.headerTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>
            {getTabTitle()}
          </Text>
          <View style={styles.headerRight}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환'} hitSlop={4} onPress={toggleTheme} style={styles.themeToggle}>
              <Ionicons
                name={theme === 'dark' ? 'sunny' : 'moon'}
                size={18}
                color={activeColors.textBody}
              />
            </TouchableOpacity>
            {avatarUrl ? (
              <Image resizeMethod="resize" source={{ uri: avatarUrl }} style={styles.headerAvatar} />
            ) : (
              <Ionicons name="person-circle" size={22} color={activeColors.textMuted} />
            )}
            <Text style={[styles.headerUserText, { color: activeColors.textBody }]}>
              {nickname}
            </Text>
          </View>
        </View>
      )}

      {/* Main View Port Container */}
      <View style={[styles.mainViewport, { backgroundColor: activeColors.bgBody }]}>
        {activeTab === 'schedule' && (
          <CalendarScreen
            theme={theme}
            logs={logs}
            myTeam={myTeam}
            schedule={schedule}
            isAdFree={isAdFree}
            onWriteDiary={(matchDetails) => {
              setWriteAutofill(matchDetails);
              setActiveTab('record');
            }}
            onOpenPastGames={(season) => openPastGames('schedule', season)}
            onViewDiaryDetail={(logId) => {
              setFocusedLogId(logId);
              setIsWriting(false);
              setActiveTab('record');
            }}
          />
        )}
        {activeTab === 'record' && (
          isWriting ? (
            <DiaryWriteScreen
              theme={theme}
              onSave={handleSaveLog}
              onCancel={() => {
                setIsWriting(false);
                setEditingLog(null);
              }}
              autofillData={writeAutofill}
              clearAutofill={() => setWriteAutofill(null)}
              editLogData={editingLog}
              firstStep={editingLog ? editStep : 1}
              existingExpenses={expenses.filter((e) => e.matchId === editingLog?.id)}
              goods={goods}
              existingGoodsIds={goodsLogLinks.filter((l) => l.diary_log_id === editingLog?.id).map((l) => l.goods_id)}
              onSaveGoods={handleSaveGoodsItem}
              isPremium={isPremium}
              friends={friends}
              schedule={schedule}
              logs={logs}
              myTeam={myTeam}
              onViewLog={(logId) => {
                setIsWriting(false);
                setEditingLog(null);
                setFocusedLogId(logId);
              }}
            />
          ) : (
            <View style={{ flex: 1 }}>
                <DiaryListScreen
                  theme={theme}
                  logs={logs}
                  expenses={expenses}
                  myTeam={myTeam}
                  nickname={nickname}
                  avatarUrl={avatarUrl}
                  isAdFree={isAdFree}
                  goods={goods}
                  goodsLogLinks={goodsLogLinks}
                  onDeleteLog={handleDeleteLog}
                  onOpenWriteForm={() => setIsWriting(true)}
                  onOpenPastGames={() => openPastGames('record')}
                  guideLogIds={savedGames?.guide ? savedGames.logs.map((log) => log.id) : null}
                  onGuideEnd={() => setSavedGames(null)}
                  holdGuide={!!savedGames}
                  focusedLogId={focusedLogId}
                  clearFocusedLogId={() => setFocusedLogId(null)}
                  onEditLog={(log, step = 1) => {
                    setEditStep(step);
                    setEditingLog(log);
                    setIsWriting(true);
                  }}
                />
            </View>
          )
        )}
        {activeTab === 'past' && (
          <PastGamesScreen
            theme={theme}
            schedule={schedule}
            logs={logs}
            myTeam={myTeam}
            season={pastGames.season}
            onSave={handleSavePastGames}
            onClose={() => setActiveTab(pastGames.from)}
          />
        )}
        {activeTab === 'analysis' && (
          <AnalysisScreen
            theme={theme}
            logs={logs}
            myTeam={myTeam}
          />
        )}
        {activeTab === 'wallet' && (
          <WalletScreen
            theme={theme}
            expenses={expenses}
            logs={logs}
            isAdFree={isAdFree}
            onSaveExpense={handleSaveExpense}
            onDeleteExpense={handleDeleteExpense}
          />
        )}
        {activeTab === 'mypage' && (
          <MyPageScreen
            theme={theme}
            nickname={nickname}
            myTeam={myTeam}
            avatarUrl={avatarUrl}
            logs={logs}
            goods={goods}
            goodsLogLinks={goodsLogLinks}
            expenses={expenses}
            onLogout={handleLogout}
            onWithdraw={handleWithdraw}
            onSaveSettings={handleSaveSettings}
            onSaveGoods={handleSaveGoodsItem}
            onDeleteGoods={handleDeleteGoodsItem}
            themeMode={themeMode}
            onSetThemeMode={setThemeMode}
            customAccent={customAccent}
            onSetCustomAccent={setCustomAccent}
            isPremium={isPremium}
            onSetIsPremium={setIsPremium}
            adFreeUntil={adFreeUntil}
            onSetAdFreeUntil={setAdFreeUntil}
            isAdFree={isAdFree}
            userId={session?.user?.id}
            pendingFriendCode={pendingFriendCode}
            friends={friends}
            onFriendsChange={setFriends}
            onConsumeFriendCode={() => setPendingFriendCode(null)}
            noticesRequested={noticesRequested}
            onNoticesOpened={() => setNoticesRequested(false)}
            character={character}
          />
        )}
      </View>

      {/* Premium Bottom Tab Navigation Bar (hidden while writing a diary entry so the wizard flow gets full-screen focus) */}
      {!isWriting && ['schedule', 'record', 'wallet', 'mypage'].includes(activeTab) && <AdBanner hidden={isAdFree} />}
      {!isWriting && activeTab !== 'past' && <TabBar active={activeTab} onChange={setActiveTab} theme={theme} />}
      <AppAlertHost theme={theme} />
      <SaveStamp theme={theme} />
      {savedGames && !savedGames.guide && (
        <StampFlip
          theme={theme}
          logs={savedGames.logs}
          team={myTeam}
          points={savedGames.points}
          onDetails={() => closeStamps(true)}
          onClose={() => closeStamps(false)}
        />
      )}
      <RewardSheet theme={theme} />
      <AchievementModal theme={theme} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    ...webContentWidth,
    flex: 1,
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  themeToggle: {
    padding: 6,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  headerUserText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  mainViewport: {
    flex: 1,
  },
});

