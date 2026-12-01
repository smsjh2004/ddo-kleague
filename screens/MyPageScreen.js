import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Animated,
} from 'react-native';
import { Colors } from '../constants/Colors';
import useBack from '../hooks/useBack';
import { storage } from '../utils/storage';
import { getBingoGrid, getStampedStadiumKeys } from '../constants/stadiumBingo';
import { getAchievementTitle, getAchievements, calculateOutcome } from '../utils/achievements';
import useDragReorder from '../hooks/useDragReorder';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import SettingsScreen from './SettingsScreen';
import ProfileEditScreen from './ProfileEditScreen';
import AchievementsScreen from './AchievementsScreen';
import FriendsScreen from './FriendsScreen';
import GoodsScreen from './GoodsScreen';
import BingoScreen from './BingoScreen';
import { restyle } from '../utils/restyle';

const DEFAULT_SECTION_ORDER = ['achievements', 'friends', 'goods', 'bingo'];
const SECTION_ORDER_KEY = 'kleague_mypage_section_order';
const TILE_ROW_HEIGHT = 88; // tile height + marginBottom, used to convert drag distance into swaps

export default function MyPageScreen({
  theme = 'light',
  nickname,
  myTeam,
  avatarUrl,
  logs = [],
  goods = [],
  goodsLogLinks = [],
  onLogout,
  onWithdraw,
  onSaveSettings,
  onSaveGoods,
  onDeleteGoods,
  themeMode,
  onSetThemeMode,
  customAccent,
  onSetCustomAccent,
  isPremium,
  onSetIsPremium,
  adFreeUntil,
  onSetAdFreeUntil,
  isAdFree = false,
  userId,
  pendingFriendCode,
  onConsumeFriendCode,
  friendCount = 0,
}) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [profileEditVisible, setProfileEditVisible] = useState(false);
  const [activeSubScreen, setActiveSubScreen] = useState(null); // achievements, friends, goods, bingo
  const [sectionOrder, setSectionOrder] = useState(DEFAULT_SECTION_ORDER);
  const [editMode, setEditMode] = useState(false);

  // Friend deep link (kleaguediary://friend/CODE) - jump straight into the
  // friends subscreen; FriendsScreen consumes the code from there.
  useEffect(() => {
    if (pendingFriendCode) {
      setSettingsVisible(false);
      setProfileEditVisible(false);
      setActiveSubScreen('friends');
    }
  }, [pendingFriendCode]);

  useEffect(() => {
    storage.getItem(SECTION_ORDER_KEY, DEFAULT_SECTION_ORDER).then((saved) => {
      const isValid = Array.isArray(saved) &&
        saved.length === DEFAULT_SECTION_ORDER.length &&
        DEFAULT_SECTION_ORDER.every((k) => saved.includes(k));
      setSectionOrder(isValid ? saved : DEFAULT_SECTION_ORDER);
    });
  }, []);

  const moveSection = (key, direction) => {
    const index = sectionOrder.indexOf(key);
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
    setSectionOrder(next);
    storage.setItem(SECTION_ORDER_KEY, next);
  };

  // Drag-to-reorder for the tile list, via the left-side drag handle.
  const { dragKey, dragY, getDragResponder } = useDragReorder(
    sectionOrder, setSectionOrder, TILE_ROW_HEIGHT, SECTION_ORDER_KEY
  );

  const title = useMemo(() => getAchievementTitle(logs, myTeam), [logs, myTeam]);
  const achievements = useMemo(
    () => getAchievements(logs, myTeam, goods, goodsLogLinks),
    [logs, myTeam, goods, goodsLogLinks]
  );
  const unlockedCount = useMemo(() => achievements.filter((a) => a.unlocked).length, [achievements]);
  const k1Stamped = useMemo(
    () => getStampedStadiumKeys(logs, getBingoGrid('k1', myTeam, 0)).size,
    [logs, myTeam]
  );
  const k2Stamped = useMemo(
    () => getStampedStadiumKeys(logs, getBingoGrid('k2', myTeam, 0)).size,
    [logs, myTeam]
  );
  const record = useMemo(() => {
    let wins = 0; let draws = 0; let losses = 0;
    const stadiums = new Set();
    logs.forEach((log) => {
      const o = calculateOutcome(log, myTeam);
      if (o === '승') wins++; else if (o === '무') draws++; else if (o === '패') losses++;
      const st = (log.stadium || '').trim();
      if (st) stadiums.add(st);
    });
    const total = logs.length;
    return { total, wins, draws, losses, rate: total ? Math.round((wins / total) * 100) : 0, stadiums: stadiums.size };
  }, [logs, myTeam]);
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;

  useBack(settingsVisible || profileEditVisible || !!activeSubScreen, () => {
    if (settingsVisible) setSettingsVisible(false);
    else if (profileEditVisible) setProfileEditVisible(false);
    else setActiveSubScreen(null);
  });

  if (settingsVisible) {
    return (
      <SettingsScreen
        theme={theme}
        myTeam={myTeam}
        onBack={() => setSettingsVisible(false)}
        onLogout={onLogout}
        onWithdraw={onWithdraw}
        themeMode={themeMode}
        onSetThemeMode={onSetThemeMode}
        customAccent={customAccent}
        onSetCustomAccent={onSetCustomAccent}
        isPremium={isPremium}
        onSetIsPremium={onSetIsPremium}
        adFreeUntil={adFreeUntil}
        onSetAdFreeUntil={onSetAdFreeUntil}
      />
    );
  }

  if (profileEditVisible) {
    return (
      <ProfileEditScreen
        theme={theme}
        nickname={nickname}
        myTeam={myTeam}
        avatarUrl={avatarUrl}
        onBack={() => setProfileEditVisible(false)}
        onSave={(selections) => {
          onSaveSettings(selections);
          setProfileEditVisible(false);
        }}
      />
    );
  }

  if (activeSubScreen === 'achievements') {
    return (
      <AchievementsScreen
        theme={theme}
        logs={logs}
        myTeam={myTeam}
        goods={goods}
        goodsLogLinks={goodsLogLinks}
        onBack={() => setActiveSubScreen(null)}
      />
    );
  }

  if (activeSubScreen === 'friends') {
    return (
      <FriendsScreen
        theme={theme}
        onBack={() => setActiveSubScreen(null)}
        userId={userId}
        nickname={nickname}
        initialSearchCode={pendingFriendCode}
        onConsumeSearchCode={onConsumeFriendCode}
        myLogs={logs}
        myTeam={myTeam}
      />
    );
  }

  if (activeSubScreen === 'goods') {
    return (
      <GoodsScreen
        theme={theme}
        goods={goods}
        goodsLogLinks={goodsLogLinks}
        logs={logs}
        myTeam={myTeam}
        onBack={() => setActiveSubScreen(null)}
        onSaveGoods={onSaveGoods}
        onDeleteGoods={onDeleteGoods}
      />
    );
  }

  if (activeSubScreen === 'bingo') {
    return <BingoScreen theme={theme} logs={logs} myTeam={myTeam} onBack={() => setActiveSubScreen(null)} />;
  }

  const renderReorderControls = (key) => {
    if (!editMode) return null;
    const index = sectionOrder.indexOf(key);
    return (
      <View style={styles.reorderControls}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="위로 이동"
          onPress={() => moveSection(key, 'up')}
          disabled={index === 0}
          style={styles.moveBtn}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons name="chevron-up" size={16} color={index === 0 ? activeColors.borderColor : activeColors.textBody} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="아래로 이동"
          onPress={() => moveSection(key, 'down')}
          disabled={index === sectionOrder.length - 1}
          style={styles.moveBtn}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        >
          <Ionicons name="chevron-down" size={16} color={index === sectionOrder.length - 1 ? activeColors.borderColor : activeColors.textBody} />
        </TouchableOpacity>
      </View>
    );
  };

  const renderTile = (key, icon, label, subtitle, progress) => (
    <Animated.View
      key={key}
      style={[
        styles.tile,
        { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor },
        dragKey === key && [styles.tileDragging, { transform: [{ translateY: dragY }] }],
      ]}
    >
      {editMode && (
        <View
          style={styles.dragHandle}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          {...getDragResponder(key).panHandlers}
        >
          <MaterialIcons name="drag-indicator" size={20} color={activeColors.textMuted} />
        </View>
      )}
      <TouchableOpacity
        style={styles.tileMain}
        onPress={() => setActiveSubScreen(key)}
        activeOpacity={0.7}
        disabled={editMode}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${subtitle}`}
      >
        <View style={[styles.tileEmojiWrap, { backgroundColor: activeColors.bgTag }]}>
          <Ionicons name={icon} size={22} color={ink} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.tileTitle, { color: ink }]}>{label}</Text>
          <Text style={[styles.tileSubtitle, { color: activeColors.textMuted }]} numberOfLines={1}>{subtitle}</Text>
          {progress != null && (
            <View style={[styles.tileBar, { backgroundColor: activeColors.bgTag }]}>
              <View style={[styles.tileBarFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: ink }]} />
            </View>
          )}
        </View>
        {!editMode && <Ionicons name="chevron-forward" size={18} color={activeColors.textMuted} />}
      </TouchableOpacity>
      {renderReorderControls(key)}
    </Animated.View>
  );

  const SECTION_RENDERERS = {
    achievements: () => renderTile('achievements', 'ribbon-outline', '업적', `${unlockedCount} / ${achievements.length} 달성`,
      achievements.length ? unlockedCount / achievements.length : 0),
    friends: () => renderTile('friends', 'people-outline', '친구', friendCount > 0 ? `친구 ${friendCount}명` : '친구 코드로 추가해 보세요'),
    goods: () => renderTile('goods', 'shirt-outline', '굿즈 보관함', goods.length > 0 ? `${goods.length}개 보관 중` : '유니폼, 머플러를 모아 보세요'),
    bingo: () => renderTile('bingo', 'location-outline', '원정 구장 도장깨기', `K리그1 ${k1Stamped}/9 · K리그2 ${k2Stamped}/16`, (k1Stamped + k2Stamped) / 25),
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {/* Profile Header Card */}
        <View style={[styles.headerCard, { backgroundColor: isDark ? '#171B22' : activeColors.brandNavy, borderColor: isDark ? activeColors.borderColor : 'transparent' }]}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTopLeft}>
              <Text style={styles.headerCardTitle}>마이페이지</Text>
            </View>
            <View style={styles.headerTopRight}>
              <TouchableOpacity accessibilityRole="button" hitSlop={6}
                onPress={() => setEditMode(!editMode)}
                style={[styles.headerIconBtn, editMode && { backgroundColor: '#F5B301' }]}
                accessibilityLabel={editMode ? '순서 편집 끝내기' : '메뉴 순서 편집'}
              >
                <Ionicons name="swap-vertical" size={18} color={editMode ? '#0B1F45' : '#ffffff'} />
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" hitSlop={6} onPress={() => setSettingsVisible(true)} style={styles.headerIconBtn} accessibilityLabel="설정">
                <Ionicons name="settings-outline" size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={styles.profileRow}
            onPress={() => setProfileEditVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`${nickname}, 프로필 편집`}
          >
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarImg, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={28} color="rgba(255,255,255,0.55)" />
              </View>
            )}
            <View style={styles.profileInfoCol}>
              <Text style={styles.nicknameText} numberOfLines={1}>{nickname}</Text>
              {myTeam ? <Text style={styles.teamLine} numberOfLines={1}>{myTeam} 팬</Text> : null}
              <View style={styles.titlePill}>
                <Ionicons name="trophy-outline" size={13} color="#F5B301" />
                <Text style={styles.titlePillText} numberOfLines={1}>{title.text}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>

          <View style={styles.statRow}>
            <View style={styles.statCell}>
              <Text style={styles.statValue}>{record.total}<Text style={styles.statUnit}>경기</Text></Text>
              <Text style={styles.statLabel}>직관</Text>
            </View>
            <View style={[styles.statCell, styles.statCellDivider]}>
              <Text style={styles.statValue}>{record.rate}<Text style={styles.statUnit}>%</Text></Text>
              <Text style={styles.statLabel}>{record.wins}승 {record.draws}무 {record.losses}패</Text>
            </View>
            <View style={[styles.statCell, styles.statCellDivider]}>
              <Text style={styles.statValue}>{record.stadiums}<Text style={styles.statUnit}>곳</Text></Text>
              <Text style={styles.statLabel}>다녀온 구장</Text>
            </View>
          </View>
        </View>

        {editMode && (
          <Text style={[styles.editHint, { color: activeColors.textMuted }]}>
            손잡이를 끌거나 화살표로 순서를 바꾸세요.
          </Text>
        )}

        {sectionOrder.map((key) => (SECTION_RENDERERS[key] ? SECTION_RENDERERS[key]() : null))}
      </ScrollView>
    </SafeAreaView>
  );
}

const redesign = {
  scrollContainer: { padding: 16, paddingBottom: 40 },
  headerCard: { borderRadius: 20 },
  titlePill: { borderRadius: 999 },
  headerCard: { borderRadius: 22, borderWidth: 1, padding: 18 },
  headerCardTitle: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  headerTopRight: { flexDirection: 'row', gap: 8 },
  headerIconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  titlePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, marginTop: 8, backgroundColor: 'rgba(255,255,255,0.12)' },
  titlePillText: { color: '#F5B301', fontSize: 12, fontWeight: '800' },
  statRow: { flexDirection: 'row', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statCellDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.14)' },
  statValue: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  statUnit: { fontSize: 13, fontWeight: '700', color: '#C7D2E5' },
  statLabel: { color: '#C7D2E5', fontSize: 11, fontWeight: '600' },
  tileEmojiWrap: { width: 44, height: 44, borderRadius: 14 },
  tile: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0, height: 78, marginBottom: 10 },
  tileBar: { height: 4, borderRadius: 2, marginTop: 8, overflow: 'hidden' },
  tileBarFill: { height: 4, borderRadius: 2 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 4 },
  avatarImg: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)' },
  profileInfoCol: { flex: 1 },
  nicknameText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  teamLine: { color: '#C7D2E5', fontSize: 13, fontWeight: '700', marginTop: 2 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  tileTitle: { fontSize: 15, fontWeight: '800' },
  tileSubtitle: { fontSize: 12, fontWeight: '600', marginTop: 2 },
};

const baseStyles = {
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  headerCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  headerCardTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#EE3224',
  },
  avatarPlaceholder: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfoCol: {
    flex: 1,
    gap: 6,
  },
  nicknameText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    flexShrink: 1,
  },
  titlePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  titlePillText: {
    color: '#FBC02D',
    fontSize: 11.5,
    fontWeight: '800',
  },
  editHint: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
    marginBottom: 10,
    marginLeft: 2,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  tileDragging: {
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
    zIndex: 10,
  },
  dragHandle: {
    paddingLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  tileEmojiWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 2,
  },
  tileSubtitle: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  reorderControls: {
    flexDirection: 'row',
    gap: 2,
    paddingRight: 12,
  },
  moveBtn: {
    padding: 3,
  },
};

const styles = StyleSheet.create(restyle(baseStyles, redesign));
