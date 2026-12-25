import React, { useState, useEffect, useRef } from 'react';
import { Text, View, Image, FlatList, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import useBack from '../hooks/useBack';
import { sectionLabelBase } from '../constants/sharedStyles';
import { listFriendDiaryLogs, listFriendshipsWith } from '../utils/api';
import { getAchievements, recordOf } from '../utils/achievements';
import FeedPost from '../components/FeedPost';
import FriendLogDetailScreen from './FriendLogDetailScreen';
import { friendLogOf, relationOf } from '../utils/friendLog';
import SafetyMenu from '../components/SafetyMenu';
import Ionicons from '@expo/vector-icons/Ionicons';
import DetailLayer from '../components/ui/DetailLayer';
import useFeedDetail from '../hooks/useFeedDetail';
import LoadError from '../components/ui/LoadError';
import ScreenHeader from '../components/ui/ScreenHeader';

export default function FriendProfileScreen({ theme = 'light', friend, userId, onBack, onBlocked, onGone, myLogs = [], myTeam }) {
  const activeColors = Colors[theme];

  const [logs, setLogs] = useState(null); // null while loading
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const { viewing, transition, open, close } = useFeedDetail();

  const gone = useRef(onGone);
  useEffect(() => { gone.current = onGone; });

  useEffect(() => {
    let cancelled = false;
    setError(null);
    // Someone who left or unfriended me reads as an empty diary, not an error,
    // so ask whether we are still friends too.
    Promise.all([listFriendshipsWith(userId, friend.id), listFriendDiaryLogs(friend.id)])
      .then(([links, rows]) => {
        if (cancelled) return;
        if (relationOf(links || [], userId) !== 'friend') gone.current();
        else setLogs((rows || []).map(friendLogOf));
      })
      .catch((reason) => { if (!cancelled) setError(reason); });
    return () => { cancelled = true; };
  }, [friend.id, userId, attempt]);

  const isLoading = logs === null;
  const safeLogs = logs || [];
  const achievements = getAchievements(safeLogs, friend.my_team);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalMatches = safeLogs.length;
  const record = recordOf(safeLogs, friend.my_team);

  // "함께한 직관" - computed from MY OWN logs tagged with this friend as one
  // of possibly several companions (companionFriendIds), not the friend's logs above.
  const togetherLogs = (myLogs || []).filter((log) => Array.isArray(log.companionFriendIds) && log.companionFriendIds.includes(friend.id));
  const togetherTotal = togetherLogs.length;
  const together = recordOf(togetherLogs, myTeam);

  useBack(!!viewing, close);

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader
        theme={theme}
        title="프로필"
        onBack={onBack}
        right={<SafetyMenu theme={theme} target={friend} onBlocked={onBlocked} />}
      />

      <FlatList
        data={safeLogs}
        keyExtractor={(log) => log.id}
        contentContainerStyle={styles.list}
        initialNumToRender={2}
        windowSize={5}
        ItemSeparatorComponent={<View style={[styles.gap, { backgroundColor: activeColors.bgTag }]} />}
        renderItem={({ item: log }) => (
          <FeedPost theme={theme} log={log} author={friend} showAuthor={false} transition={transition} onOpen={(page) => open(log, page)} />
        )}
        ListHeaderComponent={(
        <View style={styles.header}>
        <View style={[styles.headerCard, { backgroundColor: activeColors.brandNavy }]}>
          <View style={styles.avatarWrap}>
            {friend.avatar_url ? (
              <Image resizeMethod="resize" source={{ uri: friend.avatar_url }} style={styles.avatarImg} />
            ) : (
              <View style={[styles.avatarImg, styles.avatarPlaceholder]}>
                <Ionicons name="person" size={30} color="rgba(255,255,255,0.5)" />
              </View>
            )}
          </View>
          <Text style={styles.nicknameText} numberOfLines={1}>{friend.nickname}</Text>
          <Text style={styles.teamText} numberOfLines={1}>
            {friend.my_team ? `${friend.my_team} 팬` : ''}
          </Text>
        </View>

        {error ? (
          <LoadError theme={theme} error={error} onRetry={() => setAttempt((n) => n + 1)} style={styles.loadError} />
        ) : isLoading ? (
          <ActivityIndicator size="small" color={activeColors.brandNavy} style={{ marginTop: 20 }} />
        ) : (
          <>
            <View style={styles.statsRow}>
              <View style={[styles.statCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                <Text style={[styles.statValue, { color: activeColors.brandRed }]}>{Math.round(record.winRate)}%</Text>
                <Text style={[styles.statLabel, { color: activeColors.textMuted }]}>승률</Text>
                <Text style={[styles.statSub, { color: activeColors.textMuted }]}>{record.played}전 {record.wins}승</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                <Text style={[styles.statValue, { color: activeColors.brandRed }]}>{unlockedCount} / {achievements.length}</Text>
                <Text style={[styles.statLabel, { color: activeColors.textMuted }]}>업적</Text>
              </View>
            </View>

            {togetherTotal > 0 && (
              <View style={[styles.togetherCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                <Text style={[styles.togetherLabel, { color: activeColors.textMuted }]}>
                  함께한 직관 {togetherTotal}회
                </Text>
                <Text style={[styles.togetherRecord, { color: activeColors.textBody }]}>
                  {together.wins}승 {together.draws}무 {together.losses}패{together.watched ? ` · 관전 ${together.watched}` : ''}
                </Text>
              </View>
            )}

            <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>
              직관 일지 {totalMatches}
            </Text>
            {safeLogs.length === 0 && (
              <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
                <Ionicons name="football-outline" size={26} color={activeColors.textMuted} />
                <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                  아직 일지가 없어요
                </Text>
              </View>
            )}
          </>
        )}
        </View>
        )}
      />

      {viewing && (
        <DetailLayer transition={transition}>
          <FriendLogDetailScreen
            theme={theme}
            log={viewing}
            author={friend}
            transition={transition}
            onBack={close}
            onBlocked={onBlocked}
          />
        </DetailLayer>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loadError: { marginTop: 16 },
  list: { paddingBottom: 40 },
  header: { paddingHorizontal: 16, paddingTop: 16 },
  gap: { height: 8 },
  headerCard: {
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarWrap: {
    marginBottom: 12,
  },
  avatarImg: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  avatarPlaceholder: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  nicknameText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
  },
  teamText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 4,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 18,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '900',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
  },
  statSub: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 6,
  },
  sectionLabel: {
    ...sectionLabelBase,
    marginTop: 20,
    marginBottom: 10,
    marginLeft: 2,
  },
  togetherCard: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 10,
    alignItems: 'center',
  },
  togetherLabel: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  togetherRecord: {
    fontSize: 17,
    fontWeight: '900',
    marginTop: 4,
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
  },
});
