import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Colors } from '../constants/Colors';
import useBack from '../hooks/useBack';
import { getBingoGrid, getStampedStadiumKeys } from '../constants/stadiumBingo';
import { getAchievementTitle, getAchievements } from '../utils/achievements';
import Ionicons from '@expo/vector-icons/Ionicons';
import SettingsScreen from './SettingsScreen';
import ProfileEditScreen from './ProfileEditScreen';
import AchievementsScreen from './AchievementsScreen';
import FriendsScreen from './FriendsScreen';
import GoodsScreen from './GoodsScreen';
import BingoScreen from './BingoScreen';
import ClosetScreen from './ClosetScreen';
import CharacterCard from '../components/CharacterCard';
import CoachMarks from '../components/CoachMarks';

export default function MyPageScreen({
  theme = 'light',
  nickname,
  myTeam,
  avatarUrl,
  logs = [],
  goods = [],
  goodsLogLinks = [],
  expenses = [],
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
  character,
}) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [profileEditVisible, setProfileEditVisible] = useState(false);
  const [activeSubScreen, setActiveSubScreen] = useState(null); // achievements, friends, goods, bingo, closet
  const coach = { scroll: useRef(null), closet: useRef(null), achievements: useRef(null), friends: useRef(null), goods: useRef(null), bingo: useRef(null) };

  // Friend deep link (kleaguediary://friend/CODE) - jump straight into the
  // friends subscreen; FriendsScreen consumes the code from there.
  useEffect(() => {
    if (pendingFriendCode) {
      setSettingsVisible(false);
      setProfileEditVisible(false);
      setActiveSubScreen('friends');
    }
  }, [pendingFriendCode]);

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
        expenses={expenses}
        author={{ nickname, avatarUrl }}
        onBack={() => setActiveSubScreen(null)}
        onSaveGoods={onSaveGoods}
        onDeleteGoods={onDeleteGoods}
      />
    );
  }

  if (activeSubScreen === 'closet' && character) {
    return <ClosetScreen theme={theme} character={character} myTeam={myTeam} onBack={() => setActiveSubScreen(null)} />;
  }

  if (activeSubScreen === 'bingo') {
    return <BingoScreen theme={theme} logs={logs} myTeam={myTeam} onBack={() => setActiveSubScreen(null)} />;
  }

  const renderTile = (key, icon, label, subtitle, progress) => (
    <View
      key={key}
      ref={coach[key]}
      collapsable={false}
      style={[styles.tile, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
    >
      <TouchableOpacity
        style={styles.tileMain}
        onPress={() => setActiveSubScreen(key)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={[label, subtitle].filter(Boolean).join(', ')}
      >
        <View style={[styles.tileEmojiWrap, { backgroundColor: activeColors.bgTag }]}>
          <Ionicons name={icon} size={22} color={ink} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.tileTitle, { color: ink }]}>{label}</Text>
          {!!subtitle && <Text style={[styles.tileSubtitle, { color: activeColors.textMuted }]} numberOfLines={1}>{subtitle}</Text>}
          {progress != null && (
            <View style={[styles.tileBar, { backgroundColor: activeColors.bgTag }]}>
              <View style={[styles.tileBarFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: ink }]} />
            </View>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={activeColors.textMuted} />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScrollView ref={coach.scroll} contentContainerStyle={styles.scrollContainer}>
        {/* Profile Header Card */}
        <View style={[styles.headerCard, { backgroundColor: isDark ? '#171B22' : activeColors.brandNavy, borderColor: isDark ? activeColors.borderColor : 'transparent' }]}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTopLeft}>
              <Text style={styles.headerCardTitle}>마이페이지</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" hitSlop={6} onPress={() => setSettingsVisible(true)} style={styles.headerIconBtn} accessibilityLabel="설정">
              <Ionicons name="settings-outline" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.profileRow}
            onPress={() => setProfileEditVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={`${nickname}, 프로필 편집`}
          >
            {avatarUrl ? (
              <Image resizeMethod="resize" source={{ uri: avatarUrl }} style={styles.avatarImg} />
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
        </View>

        {character && (
          <View ref={coach.closet} collapsable={false}>
            <CharacterCard character={character} colors={activeColors} isDark={isDark} onOpenCloset={() => setActiveSubScreen('closet')} />
          </View>
        )}

        {renderTile('achievements', 'ribbon-outline', '업적', `${unlockedCount} / ${achievements.length}`,
          achievements.length ? unlockedCount / achievements.length : 0)}
        {renderTile('friends', 'people-outline', '친구', friendCount > 0 ? `${friendCount}명` : '')}
        {renderTile('goods', 'shirt-outline', '굿즈 보관함', goods.length > 0 ? `${goods.length}개` : '')}
        {renderTile('bingo', 'location-outline', '원정 구장 도장깨기', `K리그1 ${k1Stamped}/9 · K리그2 ${k2Stamped}/9`, (k1Stamped + k2Stamped) / 18)}
      </ScrollView>
      <CoachMarks
        id="mypage"
        theme={theme}
        active={!settingsVisible && !profileEditVisible}
        steps={[
          ...(character ? [{ target: coach.closet, scrollRef: coach.scroll, scrollOffset: 16, title: '옷장을 꾸며 보세요', body: '직관 일지를 쓰면 포인트가 쌓여요. 포인트로 응원 캐릭터의 모자, 유니폼, 응원도구를 사서 입힐 수 있어요.' }] : []),
          { target: coach.achievements, scrollRef: coach.scroll, title: '업적으로 포인트를 벌어요', body: '첫 직관, 연승, 새 구장처럼 업적을 달성할 때마다 포인트를 더 받아요.' },
          { target: coach.friends, scrollRef: coach.scroll, title: '친구를 추가해 보세요', body: '친구 코드로 친구를 추가하면 친구의 직관 피드를 볼 수 있어요.' },
          { target: coach.goods, scrollRef: coach.scroll, title: '굿즈를 모아 보세요', body: '유니폼, 머플러처럼 가진 굿즈를 굿즈 보관함에 등록해 두고 일지에도 붙일 수 있어요.' },
          { target: coach.bingo, scrollRef: coach.scroll, title: '원정 구장 도장깨기', body: '다녀온 원정 구장이 빙고판에 도장으로 찍혀요. K리그 모든 구장을 채워 보세요.' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  headerCard: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTopLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerCardTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 4,
  },
  avatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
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
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '900',
    flexShrink: 1,
  },
  titlePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  titlePillText: {
    color: '#F5B301',
    fontSize: 12,
    fontWeight: '800',
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0,
    shadowRadius: 6,
    elevation: 0,
    height: 78,
  },
  tileMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  tileEmojiWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  tileSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  tileBar: { height: 4, borderRadius: 2, marginTop: 8, overflow: 'hidden' },
  tileBarFill: { height: 4, borderRadius: 2 },
  teamLine: { color: '#C7D2E5', fontSize: 13, fontWeight: '700', marginTop: 2 },
});

