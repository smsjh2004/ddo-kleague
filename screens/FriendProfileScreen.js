import React, { useState, useEffect } from 'react';
import { Animated, Text, View, Image, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import { OutcomeColors } from '../constants/theme';
import useBack from '../hooks/useBack';
import { sectionLabelBase } from '../constants/sharedStyles';
import { listFriendDiaryLogs } from '../utils/api';
import { getAchievementTitle, getAchievements, calculateOutcome, recordOf } from '../utils/achievements';
import TeamBadge from '../components/TeamBadge';
import FriendLogDetailScreen from './FriendLogDetailScreen';
import SafetyMenu from '../components/SafetyMenu';
import Ionicons from '@expo/vector-icons/Ionicons';
import DetailLayer from '../components/ui/DetailLayer';
import usePhotoTransition from '../hooks/usePhotoTransition';
import ScreenHeader from '../components/ui/ScreenHeader';

// diary_logs comes back snake_case from Supabase - achievements.js expects
// the same camelCase shape the local logs array uses everywhere else.
function toCamelLog(row) {
  return {
    id: row.id,
    homeTeam: row.home_team,
    awayTeam: row.away_team,
    homeScore: row.home_score,
    awayScore: row.away_score,
    date: row.match_date,
    stadium: row.stadium,
    rating: row.rating,
    weather: row.weather,
    companion: row.companion,
    refereeScore: row.referee_score,
    review: row.review || '',
    photo: row.photo_url || null,
    photos: row.photo_url ? [row.photo_url] : [],
  };
}

// The feed card rounds its photo's top corners.
const PHOTO_CORNERS = { borderTopLeftRadius: 13, borderTopRightRadius: 13 };

export default function FriendProfileScreen({ theme = 'light', friend, onBack, onBlocked, myLogs = [], myTeam }) {
  const activeColors = Colors[theme];

  const [logs, setLogs] = useState(null); // null while loading
  const [viewingLog, setViewingLog] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listFriendDiaryLogs(friend.id).then((rows) => {
      if (cancelled) return;
      setLogs((rows || []).map(toCamelLog));
    });
    return () => { cancelled = true; };
  }, [friend.id]);

  const isLoading = logs === null;
  const safeLogs = logs || [];
  const title = getAchievementTitle(safeLogs, friend.my_team);
  const achievements = getAchievements(safeLogs, friend.my_team);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const totalMatches = safeLogs.length;
  const record = recordOf(safeLogs, friend.my_team);

  // "함께한 직관" - computed from MY OWN logs tagged with this friend as one
  // of possibly several companions (companionFriendIds), not the friend's logs above.
  const togetherLogs = (myLogs || []).filter((log) => Array.isArray(log.companionFriendIds) && log.companionFriendIds.includes(friend.id));
  const togetherTotal = togetherLogs.length;
  const together = recordOf(togetherLogs, myTeam);

  const transition = usePhotoTransition({ onClosed: () => setViewingLog(null) });
  const flightOf = (log) => ({ id: log.id, uri: log.photo, radii: PHOTO_CORNERS });
  const closeLog = () => transition.close(viewingLog?.photo ? flightOf(viewingLog) : null);
  useBack(!!viewingLog, closeLog);

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader
        theme={theme}
        title="프로필"
        onBack={onBack}
        right={<SafetyMenu theme={theme} target={friend} onBlocked={onBlocked} />}
      />

      <ScrollView contentContainerStyle={styles.scrollContainer}>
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
          <View style={styles.titlePill}>
            <Text style={styles.titlePillText} numberOfLines={1}>{title.emoji} {title.text}</Text>
          </View>
        </View>

        {isLoading ? (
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
            {safeLogs.length === 0 ? (
              <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
                <Ionicons name="football-outline" size={26} color={activeColors.textMuted} />
                <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                  아직 일지가 없어요
                </Text>
              </View>
            ) : (
              safeLogs.map((log) => {
                const outcome = calculateOutcome(log, friend.my_team);
                return (
                  <TouchableOpacity
                    key={log.id}
                    style={[styles.feedCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                    onPress={() => transition.open(flightOf(log), () => setViewingLog(log))}
                    activeOpacity={0.85}
                  >
                    {log.photo && (
                      <Animated.Image resizeMethod="resize" {...transition.thumbProps(log.id)} source={{ uri: log.photo }} style={[styles.feedImage, { opacity: transition.thumbOpacity(log.id) }]} />
                    )}
                    <View style={styles.feedBody}>
                      <View style={styles.feedTopRow}>
                        <View style={styles.feedMatchupRow}>
                          <TeamBadge teamName={log.homeTeam} size={16} />
                          <Text style={[styles.feedMatchupText, { color: activeColors.textBody }]} numberOfLines={1}>
                            {log.homeTeam} {log.homeScore} : {log.awayScore} {log.awayTeam}
                          </Text>
                          <TeamBadge teamName={log.awayTeam} size={16} />
                        </View>
                        <View style={[styles.feedOutcomeBadge, { backgroundColor: `${OutcomeColors[outcome]}22` }]}>
                          <Text style={[styles.feedOutcomeText, { color: OutcomeColors[outcome] }]}>{outcome}</Text>
                        </View>
                      </View>
                      <Text style={[styles.feedMetaText, { color: activeColors.textMuted }]}>
                        {log.date} | {log.stadium}
                      </Text>
                      {log.review ? (
                        <Text style={[styles.feedReviewText, { color: activeColors.textBody }]} numberOfLines={3}>
                          {log.review}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {viewingLog && (
        <DetailLayer transition={transition}>
          <FriendLogDetailScreen
            theme={theme}
            log={viewingLog}
            author={friend}
            transition={transition}
            onBack={closeLog}
            onBlocked={onBlocked}
          />
        </DetailLayer>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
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
  titlePill: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  titlePillText: {
    color: '#FBC02D',
    fontSize: 12,
    fontWeight: '800',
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
  feedCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 10,
  },
  feedImage: {
    width: '100%',
    height: 160,
    resizeMode: 'cover',
  },
  feedBody: {
    padding: 12,
    gap: 4,
  },
  feedTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  feedMatchupRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedMatchupText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '800',
  },
  feedOutcomeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  feedOutcomeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  feedMetaText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  feedReviewText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
    marginTop: 4,
  },
});
