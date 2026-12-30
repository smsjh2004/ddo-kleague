import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
  Share,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Colors } from '../constants/Colors';
import { SITE_URL } from '../constants/site';
import useBack from '../hooks/useBack';
import { sectionLabelBase } from '../constants/sharedStyles';
import { showAlert } from '../utils/appAlert';
import {
  ensureFriendCode,
  findProfileByFriendCode,
  listFriendshipsWith,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  listPendingRequests,
  listFriends,
  listFriendsFeed,
  removeFriend,
  cancelFriendRequest,
  listSentRequests,
  listBlocks,
  listDepartedFriends,
  removeDepartedFriend,
  unblockUser,
} from '../utils/api';
import { errorAlert } from '../utils/apiError';
import { storage } from '../utils/storage';
import { friendLogOf, friendsOf, relationOf } from '../utils/friendLog';
import FeedPost from '../components/FeedPost';
import SafetyMenu from '../components/SafetyMenu';
import ProfileMark from '../components/ProfileMark';
import TeamBadge from '../components/TeamBadge';
import FriendProfileScreen from './FriendProfileScreen';
import FriendLogDetailScreen from './FriendLogDetailScreen';
import Ionicons from '@expo/vector-icons/Ionicons';
import DetailLayer from '../components/ui/DetailLayer';
import useFeedDetail from '../hooks/useFeedDetail';
import LoadError from '../components/ui/LoadError';
import ScreenHeader from '../components/ui/ScreenHeader';

// Names of the people I sent a request to, kept on this phone: the server does
// not show their profile until they accept.
const sentNamesKey = (userId) => `kleague_sent_names:${userId}`;

export default function FriendsScreen({
  theme = 'light',
  friends = [],
  onFriendsChange,
  onBack,
  userId,
  nickname,
  initialSearchCode,
  onConsumeSearchCode,
  myLogs,
  myTeam,
}) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';

  const [myCode, setMyCode] = useState('');
  const [pendingRequests, setPendingRequests] = useState([]);
  const [searchCode, setSearchCode] = useState('');
  const [searchResult, setSearchResult] = useState(null); // null | 'notfound' | profile row with `relation`
  const [searching, setSearching] = useState(false);
  const [sending, setSending] = useState(false);
  const [viewingFriend, setViewingFriend] = useState(null);
  const [activeTab, setActiveTab] = useState('list'); // list | feed
  const [feedLogs, setFeedLogs] = useState(null); // null while loading
  const [feedLoading, setFeedLoading] = useState(false);
  const feed = useFeedDetail();
  const [blocks, setBlocks] = useState([]);
  const [departed, setDeparted] = useState([]); // friends who deleted their account
  const [sentRequests, setSentRequests] = useState([]);
  const [sentNames, setSentNames] = useState({});
  const [listError, setListError] = useState(null);
  const [feedError, setFeedError] = useState(null);
  const [searchError, setSearchError] = useState(null);
  const [feedAttempt, setFeedAttempt] = useState(0);

  useEffect(() => {
    if (!userId) return;
    storage.getItem(sentNamesKey(userId), {}).then((saved) => setSentNames((now) => ({ ...saved, ...now }))).catch(() => {});
    void refreshAll();
  }, [userId]);

  const friendIds = friends.map((f) => f.id).join(',');
  useEffect(() => {
    if (activeTab !== 'feed') return;
    if (!friendIds) {
      setFeedLogs([]);
      return;
    }
    let cancelled = false;
    setFeedLoading(true);
    setFeedError(null);
    listFriendsFeed(friendIds.split(','))
      .then((rows) => { if (!cancelled) setFeedLogs((rows || []).map(friendLogOf)); })
      .catch((error) => { if (!cancelled) setFeedError(error); })
      .finally(() => { if (!cancelled) setFeedLoading(false); });
    return () => { cancelled = true; };
  }, [activeTab, friendIds, feedAttempt]);

  // Deep link (kleaguediary://friend/CODE) landed - look the code up and show
  // who it belongs to. The request goes out only when the fan taps 요청 보내기:
  // once accepted it opens their diary to the other person, so a link alone
  // must never send it.
  useEffect(() => {
    if (initialSearchCode) {
      setSearchCode(initialSearchCode);
      setActiveTab('list');
      runSearch(initialSearchCode);
      if (onConsumeSearchCode) onConsumeSearchCode();
    }
  }, [initialSearchCode]);

  const refreshFriends = async () => {
    const rows = await listFriends(userId);
    onFriendsChange?.(friendsOf(rows, userId));
  };

  const refreshPendingRequests = async () => {
    const rows = await listPendingRequests(userId);
    setPendingRequests(rows.map((r) => r.requester).filter(Boolean));
  };

  const refreshSentRequests = async () => {
    setSentRequests(await listSentRequests(userId));
  };

  // Every list on this screen; one failure shows its cause above what was
  // already there.
  const refreshAll = async () => {
    const results = await Promise.allSettled([
      ensureFriendCode(userId).then((code) => { if (code) setMyCode(code); }),
      refreshFriends(),
      refreshPendingRequests(),
      refreshSentRequests(),
      refreshBlocks(),
      refreshDeparted(),
    ]);
    setListError(results.find((r) => r.status === 'rejected')?.reason || null);
  };

  const refreshBlocks = async () => {
    const rows = await listBlocks(userId);
    if (rows) setBlocks(rows);
  };

  const refreshDeparted = async () => {
    const rows = await listDepartedFriends(userId);
    if (rows) setDeparted(rows);
  };

  // Blocking ended the friendship or request on the server: leave their
  // screens and reload every list.
  const handleBlocked = () => {
    feed.dismiss();
    setViewingFriend(null);
    setFeedLogs(null);
    setSearchResult(null);
    void refreshAll();
  };

  // They unfriended or blocked me, or left, after this list was loaded.
  const handleFriendGone = () => {
    handleBlocked();
    showAlert('볼 수 없는 프로필이에요', '친구가 아니거나 탈퇴한 사용자예요.');
  };

  const confirmUnblock = (row) => {
    const name = row.blocked_nickname || '이 사용자';
    showAlert('차단 해제', `${name}님의 차단을 풀까요? 친구 관계는 다시 요청해야 해요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '해제',
        onPress: async () => {
          const result = await unblockUser(userId, row.blocked_id);
          if (!result.ok) showAlert('해제하지 못했어요', '잠시 후 다시 시도해 주세요.');
          refreshBlocks();
        },
      },
    ]);
  };

  const runSearch = async (rawCode) => {
    const code = (rawCode || '').trim().toUpperCase();
    if (!userId) {
      showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
      return;
    }
    if (code.length < 4) {
      showAlert('알림', '친구코드를 입력해 주세요.');
      return;
    }
    Keyboard.dismiss(); // the answer appears where the keyboard is
    setSearching(true);
    setSearchResult(null);
    setSearchError(null);
    try {
      const profile = await findProfileByFriendCode(code);
      if (!profile) setSearchResult('notfound');
      else if (profile.id === userId) showAlert('알림', '자기 자신은 친구로 추가할 수 없어요.');
      else setSearchResult({ ...profile, relation: await relationWith(profile.id) });
    } catch (error) {
      setSearchError(error);
    } finally {
      setSearching(false);
    }
  };

  const relationWith = async (otherId) => relationOf(await listFriendshipsWith(userId, otherId), userId);

  const rememberSentName = (profile) => {
    setSentNames((names) => {
      const next = { ...names, [profile.id]: { nickname: profile.nickname, my_team: profile.my_team } };
      storage.setItem(sentNamesKey(userId), next).catch(() => {});
      return next;
    });
  };

  // Also accepts, when they asked first.
  const handleSendRequest = async (profile) => {
    if (sending) return;
    setSending(true);
    try {
      // The card may be old: they can have asked or accepted since the search.
      const before = await relationWith(profile.id);
      if (before === 'none' || before === 'received') await sendFriendRequest(userId, profile.id);
      const relation = before === 'none' ? 'sent' : before === 'received' ? 'friend' : before;
      if (relation === 'sent') rememberSentName(profile);
      setSearchResult({ ...profile, relation });
      if (before === 'none') {
        showAlert('요청 완료', `${profile.nickname}님에게 친구 요청을 보냈어요. 상대가 수락하면 친구가 돼요!`);
      }
    } catch (error) {
      showAlert(...errorAlert(error));
    } finally {
      setSending(false);
    }
    void refreshAll();
  };

  // Runs one change, says why when it failed, and reloads the lists.
  const change = async (work) => {
    try {
      await work();
      setSearchResult(null);
    } catch (error) {
      showAlert(...errorAlert(error));
    }
    void refreshAll();
  };

  const handleAcceptRequest = (profile) => change(() => acceptFriendRequest(profile.id, userId));

  const handleRejectRequest = (profile) => {
    showAlert('친구 요청 거절', `${profile.nickname}님의 친구 요청을 거절할까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '거절', style: 'destructive', onPress: () => change(() => rejectFriendRequest(profile.id, userId)) },
    ]);
  };

  const confirmCancelRequest = (id, name) => {
    showAlert('요청 취소', name ? `${name}님에게 보낸 친구 요청을 취소할까요?` : '보낸 친구 요청을 취소할까요?', [
      { text: '닫기', style: 'cancel' },
      {
        text: '요청 취소',
        style: 'destructive',
        onPress: () => change(async () => {
          const cancelled = await cancelFriendRequest(userId, id);
          if (!cancelled) showAlert('이미 처리된 요청이에요', '상대가 먼저 수락했거나 거절했어요.');
        }),
      },
    ]);
  };

  const confirmRemove = (profile) => {
    showAlert('친구 삭제', `${profile.nickname}님을 친구 목록에서 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => change(() => removeFriend(userId, profile.id)) },
    ]);
  };

  const handleCopyCode = async () => {
    if (!myCode) {
      if (!userId) showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
      else if (listError) showAlert(...errorAlert(listError));
      else showAlert('잠시만요', '친구코드를 불러오고 있어요.');
      return;
    }
    await Clipboard.setStringAsync(myCode);
    showAlert('복사 완료', '친구코드가 클립보드에 복사됐어요.');
  };

  // Shares a deep link that, when opened, shows my profile with a 요청 보내기
  // button (see the initialSearchCode effect above) - no manual code entry.
  const handleShareLink = async () => {
    if (!myCode) {
      if (!userId) showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
      else if (listError) showAlert(...errorAlert(listError));
      else showAlert('잠시만요', '친구코드를 불러오고 있어요.');
      return;
    }
    // Messengers only make https addresses tappable, so this goes through a web
    // page that opens kleaguediary://friend/CODE (docs/friend.html).
    const link = Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}?friend=${myCode}`
      : `${SITE_URL}/friend?friend=${myCode}`;
    try {
      await Share.share({ message: `또직관에서 친구 추가하기!\n친구코드: ${myCode}\n${link}` });
    } catch {
      showAlert('공유하지 못했어요', '잠시 후 다시 시도해 주세요.');
    }
  };

  useBack(!viewingFriend && !feed.viewing, onBack);
  useBack(!!viewingFriend || !!feed.viewing, () => {
    if (feed.viewing) feed.close();
    else setViewingFriend(null);
  });

  if (viewingFriend) {
    return (
      <FriendProfileScreen
        theme={theme}
        friend={viewingFriend}
        userId={userId}
        onBack={() => setViewingFriend(null)}
        onBlocked={handleBlocked}
        onGone={handleFriendGone}
        myLogs={myLogs}
        myTeam={myTeam}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader theme={theme} title="친구" onBack={onBack} />

      <View style={[styles.tabBar, { borderBottomColor: activeColors.borderColor }]}>
        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('list')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.tabBtnText,
            { color: activeTab === 'list' ? (isDark ? activeColors.brandRed : activeColors.brandNavy) : activeColors.textMuted }
          ]}>
            목록
          </Text>
          {activeTab === 'list' && <View style={[styles.tabUnderline, { backgroundColor: activeColors.brandRed }]} />}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.tabBtn}
          onPress={() => setActiveTab('feed')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.tabBtnText,
            { color: activeTab === 'feed' ? (isDark ? activeColors.brandRed : activeColors.brandNavy) : activeColors.textMuted }
          ]}>
            피드
          </Text>
          {activeTab === 'feed' && <View style={[styles.tabUnderline, { backgroundColor: activeColors.brandRed }]} />}
        </TouchableOpacity>
      </View>

      {activeTab === 'feed' ? (
        // Virtualized: up to 50 photos should not all be loaded at once.
        <FlatList
          data={friends.length > 0 && !feedLoading && !feedError ? feedLogs : null}
          keyExtractor={(log) => log.id}
          contentContainerStyle={feedLogs?.length > 0 ? styles.feedList : styles.scrollContainer}
          ItemSeparatorComponent={<View style={[styles.feedGap, { backgroundColor: activeColors.bgTag }]} />}
          initialNumToRender={3}
          windowSize={5}
          ListEmptyComponent={(
            friends.length === 0 && listError ? (
              <LoadError theme={theme} error={listError} onRetry={refreshAll} />
            ) : friends.length === 0 ? (
              <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
                <Ionicons name="newspaper-outline" size={28} color={activeColors.textMuted} />
                <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                  아직 친구가 없어요
                </Text>
              </View>
            ) : feedError ? (
              <LoadError theme={theme} error={feedError} onRetry={() => setFeedAttempt((n) => n + 1)} />
            ) : feedLoading || feedLogs === null ? (
              <ActivityIndicator size="small" color={activeColors.brandNavy} style={{ marginTop: 20 }} />
            ) : (
              <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
                <Ionicons name="football-outline" size={28} color={activeColors.textMuted} />
                <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                  아직 일지가 없어요
                </Text>
              </View>
            )
          )}
          renderItem={({ item: log }) => (
            <FeedPost
              theme={theme}
              log={log}
              transition={feed.transition}
              onOpen={(page) => feed.open(log, page)}
              onAuthor={() => setViewingFriend(friends.find((f) => f.id === log.author.id) || log.author)}
            />
          )}
        />
      ) : (
      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        {!userId && (
          <View style={[styles.loginBanner, { backgroundColor: 'rgba(238, 50, 36, 0.08)', borderColor: 'rgba(238, 50, 36, 0.2)' }]}>
            <Ionicons name="information-circle-outline" size={14} color={activeColors.brandRed} />
            <Text style={[styles.loginBannerText, { color: activeColors.brandRed }]}>
              로그인하면 친구를 추가할 수 있어요
            </Text>
          </View>
        )}

        {/* 내 친구코드 */}
        <View style={[styles.myCodeCard, { backgroundColor: activeColors.brandNavy }]}>
          <Text style={styles.myCodeLabel}>내 친구코드</Text>
          <Text style={styles.myCodeValue} selectable={true}>
            {myCode || '--------'}
          </Text>
          <View style={styles.myCodeBtnRow}>
            <TouchableOpacity style={styles.shareBtn} onPress={handleCopyCode} activeOpacity={0.8}>
              <Ionicons name="copy-outline" size={15} color="#ffffff" />
              <Text style={styles.shareBtnText}>코드 복사</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.shareBtn} onPress={handleShareLink} activeOpacity={0.8}>
              <Ionicons name="share-social-outline" size={15} color="#ffffff" />
              <Text style={styles.shareBtnText}>링크 공유</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 친구코드로 추가 */}
        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>친구 추가</Text>
        <View style={styles.searchRow}>
          <TextInput
            autoCorrect={false}
            style={[styles.searchInput, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
            placeholder="친구코드"
            placeholderTextColor={activeColors.textMuted}
            value={searchCode}
            onChangeText={(t) => setSearchCode(t.toUpperCase())}
            autoCapitalize="characters"
            maxLength={8}
          />
          <TouchableOpacity
            style={[styles.searchBtn, { backgroundColor: activeColors.brandNavy }]}
            onPress={() => runSearch(searchCode)}
            activeOpacity={0.8}
            disabled={searching}
          >
            <Text style={styles.searchBtnText}>{searching ? '검색 중' : '검색'}</Text>
          </TouchableOpacity>
        </View>

        {searchError && (
          <LoadError theme={theme} error={searchError} onRetry={() => runSearch(searchCode)} style={styles.searchError} />
        )}

        {searchResult === 'notfound' && (
          <View style={[styles.notFoundBox, { borderColor: activeColors.borderColor }]}>
            <Text style={[styles.notFoundText, { color: activeColors.textMuted }]}>
              친구를 찾을 수 없어요
            </Text>
          </View>
        )}

        {searchResult && searchResult !== 'notfound' && (
          <View style={[styles.resultCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
            <ProfileMark profile={searchResult} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.friendName, { color: activeColors.textBody }]}>{searchResult.nickname}</Text>
              <Text style={[styles.friendTeam, { color: activeColors.textMuted }]}>
                {searchResult.my_team || ''}
              </Text>
            </View>
            {searchResult.relation === 'friend' || searchResult.relation === 'sent' ? (
              <View style={[styles.addBtn, { backgroundColor: activeColors.bgTag }]}>
                <Ionicons
                  name={searchResult.relation === 'friend' ? 'checkmark' : 'time-outline'}
                  size={14}
                  color={activeColors.textMuted}
                />
                <Text style={[styles.addBtnText, { color: activeColors.textMuted }]}>
                  {searchResult.relation === 'friend' ? '친구' : '요청 보냄'}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: activeColors.brandRed }]}
                onPress={() => handleSendRequest(searchResult)}
                activeOpacity={0.8}
                disabled={sending}
              >
                <Ionicons name="person-add" size={14} color="#ffffff" />
                <Text style={styles.addBtnText}>
                  {searchResult.relation === 'received' ? '요청 수락' : '요청 보내기'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* 받은 친구 요청 */}
        {pendingRequests.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: activeColors.textMuted, marginTop: 24 }]}>
              받은 요청 {pendingRequests.length}
            </Text>
            {pendingRequests.map((p) => (
              <View key={p.id} style={[styles.friendRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                <ProfileMark profile={p} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.friendName, { color: activeColors.textBody }]}>{p.nickname}</Text>
                  <Text style={[styles.friendTeam, { color: activeColors.textMuted }]}>
                    {p.my_team || ''}
                  </Text>
                </View>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="친구 요청 수락"
                  onPress={() => handleAcceptRequest(p)}
                  style={[styles.requestAcceptBtn, { backgroundColor: activeColors.brandRed }]}
                  activeOpacity={0.8}
                >
                  <Ionicons name="checkmark" size={16} color="#ffffff" />
                </TouchableOpacity>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="친구 요청 거절"
                  onPress={() => handleRejectRequest(p)}
                  style={[styles.requestRejectBtn, { borderColor: activeColors.borderColor }]}
                  activeOpacity={0.8}
                >
                  <Ionicons name="close" size={16} color={activeColors.textMuted} />
                </TouchableOpacity>
                <SafetyMenu theme={theme} target={p} style={styles.requestMoreBtn} size={16} onBlocked={handleBlocked} />
              </View>
            ))}
          </>
        )}

        {/* 보낸 친구 요청 */}
        {sentRequests.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: activeColors.textMuted, marginTop: 24 }]}>
              보낸 요청 {sentRequests.length}
            </Text>
            {sentRequests.map(({ addressee_id: id, created_at: sentAt }) => {
              const known = sentNames[id];
              const day = new Date(sentAt);
              return (
                <View key={id} style={[styles.friendRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                  {known?.my_team
                    ? <TeamBadge teamName={known.my_team} size={34} />
                    : <Ionicons name="time-outline" size={24} color={activeColors.textMuted} />}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.friendName, { color: activeColors.textBody }]} numberOfLines={1}>{known?.nickname || '친구 요청'}</Text>
                    <Text style={[styles.friendTeam, { color: activeColors.textMuted }]}>{day.getMonth() + 1}월 {day.getDate()}일에 보냄</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => confirmCancelRequest(id, known?.nickname)}
                    style={[styles.unblockBtn, { borderColor: activeColors.borderColor }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${known?.nickname || ''} 친구 요청 취소`.trim()}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.unblockText, { color: activeColors.textBody }]}>취소</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        )}

        {/* 친구 목록 */}
        <Text style={[styles.sectionLabel, { color: activeColors.textMuted, marginTop: 24 }]}>
          내 친구 {friends.length}
        </Text>
        {listError && <LoadError theme={theme} error={listError} onRetry={refreshAll} style={friends.length > 0 && styles.listError} />}
        {friends.length === 0 && departed.length === 0 ? !listError && (
          <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
            <Ionicons name="people-outline" size={28} color={activeColors.textMuted} />
            <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
              아직 친구가 없어요
            </Text>
          </View>
        ) : (
          friends.map((f) => (
            <View key={f.id} style={[styles.friendRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              <TouchableOpacity
                style={styles.friendRowInfo}
                onPress={() => setViewingFriend(f)}
                activeOpacity={0.7}
              >
                <ProfileMark profile={f} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.friendName, { color: activeColors.textBody }]}>{f.nickname}</Text>
                  <Text style={[styles.friendTeam, { color: activeColors.textMuted }]}>
                    {f.my_team || ''}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="친구 삭제" onPress={() => confirmRemove(f)} style={styles.removeBtn} activeOpacity={0.7}>
                <Ionicons name="person-remove-outline" size={17} color={activeColors.textMuted} />
              </TouchableOpacity>
            </View>
          ))
        )}
        {departed.map((d) => (
          <View key={d.id} style={[styles.friendRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
            <View style={styles.friendRowInfo}>
              <Ionicons name="person-circle-outline" size={34} color={activeColors.textMuted} />
              <Text style={[styles.friendName, { flex: 1, color: activeColors.textMuted }]}>탈퇴한 사용자입니다</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="탈퇴한 사용자 지우기" onPress={() => change(() => removeDepartedFriend(userId, d.id))} style={styles.removeBtn} activeOpacity={0.7}>
              <Ionicons name="close" size={17} color={activeColors.textMuted} />
            </TouchableOpacity>
          </View>
        ))}

        {/* 차단한 사용자 */}
        {blocks.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: activeColors.textMuted, marginTop: 24 }]}>
              차단한 사용자 {blocks.length}
            </Text>
            {blocks.map((b) => (
              <View key={b.blocked_id} style={[styles.friendRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                <Ionicons name="ban-outline" size={20} color={activeColors.textMuted} />
                <Text style={[styles.friendName, { flex: 1, color: activeColors.textBody }]} numberOfLines={1}>
                  {b.blocked_nickname || '알 수 없음'}
                </Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={`${b.blocked_nickname || '사용자'} 차단 해제`}
                  onPress={() => confirmUnblock(b)}
                  style={[styles.unblockBtn, { borderColor: activeColors.borderColor }]}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.unblockText, { color: activeColors.textBody }]}>해제</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      )}
      {feed.viewing && (
        <DetailLayer transition={feed.transition}>
          <FriendLogDetailScreen
            theme={theme}
            log={feed.viewing}
            author={feed.viewing.author}
            transition={feed.transition}
            onBack={feed.close}
            onBlocked={handleBlocked}
          />
        </DetailLayer>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
  },
  tabBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tabUnderline: {
    position: 'absolute',
    bottom: -1,
    left: 24,
    right: 24,
    height: 2,
    borderRadius: 1,
  },
  feedList: { paddingBottom: 40 },
  feedGap: { height: 8 },
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  loginBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 14,
  },
  loginBannerText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
  },
  myCodeCard: {
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    marginBottom: 24,
  },
  myCodeLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '700',
  },
  myCodeValue: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 4,
    marginTop: 6,
    marginBottom: 14,
  },
  myCodeBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  shareBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  sectionLabel: {
    ...sectionLabelBase,
    marginBottom: 10,
    marginLeft: 2,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: 46,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: '700',
    minHeight: 48,
  },
  searchBtn: {
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  searchBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  searchError: { marginTop: 10 },
  listError: { marginBottom: 10 },
  notFoundBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 10,
  },
  notFoundText: {
    fontSize: 12,
    fontWeight: '600',
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    marginTop: 10,
    shadowOpacity: 0,
    elevation: 0,
  },
  friendName: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  friendTeam: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  emptyBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    marginBottom: 8,
    shadowOpacity: 0,
    elevation: 0,
  },
  friendRowInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  removeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestAcceptBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestMoreBtn: {
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
    marginRight: -6,
  },
  unblockBtn: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 14,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unblockText: {
    fontSize: 12,
    fontWeight: '800',
  },
  requestRejectBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
});

