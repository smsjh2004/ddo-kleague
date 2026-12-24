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
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  listPendingRequests,
  listFriends,
  listFriendsFeed,
  removeFriend,
  listBlocks,
  unblockUser,
} from '../utils/api';
import { friendLogOf } from '../utils/friendLog';
import FeedPost from '../components/FeedPost';
import SafetyMenu from '../components/SafetyMenu';
import TeamBadge from '../components/TeamBadge';
import FriendProfileScreen from './FriendProfileScreen';
import FriendLogDetailScreen from './FriendLogDetailScreen';
import Ionicons from '@expo/vector-icons/Ionicons';
import DetailLayer from '../components/ui/DetailLayer';
import useFeedDetail from '../hooks/useFeedDetail';
import ScreenHeader from '../components/ui/ScreenHeader';

export default function FriendsScreen({
  theme = 'light',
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
  const [friends, setFriends] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [searchCode, setSearchCode] = useState('');
  const [searchResult, setSearchResult] = useState(null); // null | 'notfound' | profile row
  const [searching, setSearching] = useState(false);
  const [viewingFriend, setViewingFriend] = useState(null);
  const [activeTab, setActiveTab] = useState('list'); // list | feed
  const [feedLogs, setFeedLogs] = useState(null); // null while loading
  const [feedLoading, setFeedLoading] = useState(false);
  const feed = useFeedDetail();
  const [blocks, setBlocks] = useState([]);

  useEffect(() => {
    if (!userId) return;
    ensureFriendCode(userId).then((code) => {
      if (code) setMyCode(code);
    });
    refreshFriends();
    refreshPendingRequests();
    refreshBlocks();
  }, [userId]);

  useEffect(() => {
    if (activeTab !== 'feed') return;
    if (friends.length === 0) {
      setFeedLogs([]);
      return;
    }
    let cancelled = false;
    setFeedLoading(true);
    listFriendsFeed(friends.map((f) => f.id)).then((rows) => {
      if (cancelled) return;
      setFeedLogs((rows || []).map(friendLogOf));
      setFeedLoading(false);
    });
    return () => { cancelled = true; };
  }, [activeTab, friends]);

  // Deep link (kleaguediary://friend/CODE) landed - look the code up and show
  // who it belongs to. The request goes out only when the fan taps 요청 보내기:
  // once accepted it opens their diary to the other person, so a link alone
  // must never send it.
  useEffect(() => {
    if (initialSearchCode) {
      setSearchCode(initialSearchCode);
      showFromCode(initialSearchCode);
      if (onConsumeSearchCode) onConsumeSearchCode();
    }
  }, [initialSearchCode]);

  const showFromCode = async (rawCode) => {
    const code = (rawCode || '').trim().toUpperCase();
    if (!userId) {
      showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
      return;
    }
    if (code.length < 4) return;
    setSearching(true);
    const profile = await findProfileByFriendCode(code);
    setSearching(false);
    if (!profile) {
      setSearchResult('notfound');
      return;
    }
    if (profile.id === userId) {
      showAlert('알림', '자기 자신은 친구로 추가할 수 없어요.');
      return;
    }
    setActiveTab('list');
    setSearchResult(profile);
  };

  const refreshFriends = async () => {
    const rows = await listFriends(userId);
    if (rows) {
      // Each row is a friendship from either side - resolve "the other person".
      setFriends(rows.map((r) => (r.requester_id === userId ? r.addressee : r.requester)).filter(Boolean));
    }
  };

  const refreshPendingRequests = async () => {
    const rows = await listPendingRequests(userId);
    if (rows) {
      setPendingRequests(rows.map((r) => r.requester).filter(Boolean));
    }
  };

  const refreshBlocks = async () => {
    const rows = await listBlocks(userId);
    if (rows) setBlocks(rows);
  };

  // Blocking ended the friendship or request on the server: leave their
  // screens and reload every list.
  const handleBlocked = () => {
    feed.dismiss();
    setViewingFriend(null);
    setFeedLogs(null);
    refreshFriends();
    refreshPendingRequests();
    refreshBlocks();
  };

  const confirmUnblock = (row) => {
    const name = row.blocked_nickname || '이 사용자';
    showAlert('차단 해제', `${name}님의 차단을 풀까요? 친구 관계는 다시 요청해야 해요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '해제',
        onPress: async () => {
          const result = await unblockUser(userId, row.blocked_id);
          if (!result.ok) showAlert('해제하지 못했어요', '잠시 후 다시 시도해주세요.');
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
      showAlert('알림', '친구코드를 입력해주세요.');
      return;
    }
    setSearching(true);
    setSearchResult(null);
    const profile = await findProfileByFriendCode(code);
    setSearching(false);
    if (!profile) {
      setSearchResult('notfound');
      return;
    }
    if (profile.id === userId) {
      showAlert('알림', '자기 자신은 친구로 추가할 수 없어요.');
      return;
    }
    setSearchResult(profile);
  };

  const handleSendRequest = async (profile) => {
    const result = await sendFriendRequest(userId, profile.id);
    if (result !== null) {
      showAlert('요청 완료', `${profile.nickname}님에게 친구 요청을 보냈어요. 상대가 수락하면 친구가 돼요!`);
      setSearchResult(null);
      setSearchCode('');
      refreshFriends();
    } else {
      showAlert('오류', '친구 요청에 실패했어요. 잠시 후 다시 시도해주세요.');
    }
  };

  const handleAcceptRequest = async (profile) => {
    await acceptFriendRequest(profile.id, userId);
    refreshPendingRequests();
    refreshFriends();
  };

  const handleRejectRequest = (profile) => {
    showAlert('친구 요청 거절', `${profile.nickname}님의 친구 요청을 거절할까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '거절',
        style: 'destructive',
        onPress: async () => {
          await rejectFriendRequest(profile.id, userId);
          refreshPendingRequests();
        },
      },
    ]);
  };

  const confirmRemove = (profile) => {
    showAlert('친구 삭제', `${profile.nickname}님을 친구 목록에서 삭제할까요?`, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          await removeFriend(userId, profile.id);
          refreshFriends();
        },
      },
    ]);
  };

  const handleCopyCode = async () => {
    if (!myCode) {
      showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
      return;
    }
    await Clipboard.setStringAsync(myCode);
    showAlert('복사 완료', '친구코드가 클립보드에 복사됐어요.');
  };

  // Shares a deep link that, when opened, shows my profile with a 요청 보내기
  // button (see the initialSearchCode effect above) - no manual code entry.
  const handleShareLink = async () => {
    if (!myCode) {
      showAlert('로그인 필요', '친구 기능은 로그인 후 이용할 수 있어요.');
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
      showAlert('공유하기 실패', '잠시 후 다시 시도해주세요.');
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
        onBack={() => setViewingFriend(null)}
        onBlocked={handleBlocked}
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
          data={friends.length > 0 && !feedLoading ? feedLogs : null}
          keyExtractor={(log) => log.id}
          contentContainerStyle={feedLogs?.length > 0 ? styles.feedList : styles.scrollContainer}
          ItemSeparatorComponent={<View style={[styles.feedGap, { backgroundColor: activeColors.bgTag }]} />}
          initialNumToRender={3}
          windowSize={5}
          ListEmptyComponent={(
            friends.length === 0 ? (
              <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
                <Ionicons name="newspaper-outline" size={28} color={activeColors.textMuted} />
                <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                  아직 친구가 없어요
                </Text>
              </View>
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
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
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

        {searchResult === 'notfound' && (
          <View style={[styles.notFoundBox, { borderColor: activeColors.borderColor }]}>
            <Text style={[styles.notFoundText, { color: activeColors.textMuted }]}>
              친구를 찾을 수 없어요
            </Text>
          </View>
        )}

        {searchResult && searchResult !== 'notfound' && (
          <View style={[styles.resultCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
            <TeamBadge teamName={searchResult.my_team} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.friendName, { color: activeColors.textBody }]}>{searchResult.nickname}</Text>
              <Text style={[styles.friendTeam, { color: activeColors.textMuted }]}>
                {searchResult.my_team || ''}
              </Text>
            </View>
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: activeColors.brandRed }]}
              onPress={() => handleSendRequest(searchResult)}
              activeOpacity={0.8}
            >
              <Ionicons name="person-add" size={14} color="#ffffff" />
              <Text style={styles.addBtnText}>요청 보내기</Text>
            </TouchableOpacity>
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
                <TeamBadge teamName={p.my_team} size={34} />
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

        {/* 친구 목록 */}
        <Text style={[styles.sectionLabel, { color: activeColors.textMuted, marginTop: 24 }]}>
          내 친구 {friends.length}
        </Text>
        {friends.length === 0 ? (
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
                <TeamBadge teamName={f.my_team} size={34} />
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

