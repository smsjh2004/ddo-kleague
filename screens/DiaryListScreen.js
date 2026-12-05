import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  FlatList,
  SafeAreaView,
  Modal,
  Image,
  Dimensions,
  TextInput,
  Animated,
  TouchableWithoutFeedback,
} from 'react-native';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import TeamBadge from '../components/TeamBadge';
import { LEAGUE_TEAMS } from '../constants/TeamData';
import { calculateOutcome } from '../utils/achievements';
import { getRefereeStatus } from '../utils/refereeStatus';
import { formatWon } from '../utils/format';
import { storage } from '../utils/storage';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import { showAlert } from '../utils/appAlert';
import { Ionicons } from '@expo/vector-icons';
import FadeInUp from '../components/ui/FadeInUp';
import PressableScale from '../components/ui/PressableScale';
import { Accent } from '../constants/theme';
import { restyle } from '../utils/restyle';

const { width, height } = Dimensions.get('window');

const VIEW_MODE_KEY = 'kleague_diarylist_viewmode_v2';

export default function DiaryListScreen({
  theme = 'light',
  logs = [],
  expenses = [],
  myTeam,
  goods = [],
  goodsLogLinks = [],
  isAdFree = false,
  onDeleteLog,
  onOpenWriteForm,
  writeAutofill,
  setWriteAutofill,
  focusedLogId,
  clearFocusedLogId,
  onEditLog,
}) {
  const [selectedLog, setSelectedLog] = useState(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  // Per-card photo index for the feed view, keyed by log id (each card cycles independently).
  const [feedPhotoIndex, setFeedPhotoIndex] = useState({});

  // Reset back to the first photo whenever a different log's detail view opens.
  useEffect(() => {
    setPhotoIndex(0);
  }, [selectedLog?.id]);

  // Restore the last-chosen view mode so it survives switching tabs and back,
  // instead of always resetting to '기본모드' on remount.
  useEffect(() => {
    storage.getItem(VIEW_MODE_KEY, 'ticket').then((saved) => {
      if (saved) setViewMode(saved);
    });
  }, []);

  const { translateY: filterTranslateY, panResponder: filterPanResponder } =
    useSwipeDismissModal(() => setFilterVisible(false));
  
  // Filter States
  const [filterTeam, setFilterTeam] = useState('all');
  const [filterOutcome, setFilterOutcome] = useState('all'); // all, win, draw, lose
  const [sortOrder, setSortOrder] = useState('newest'); // newest, oldest
  const [viewMode, setViewMode] = useState('ticket'); // ticket, large, simplified, feed
  const [filterLeagueTab, setFilterLeagueTab] = useState('K1'); // K1, K2

  // Temporary Modal Filter States
  const [tempViewMode, setTempViewMode] = useState('ticket');
  const [tempFilterOutcome, setTempFilterOutcome] = useState('all');
  const [tempFilterTeam, setTempFilterTeam] = useState('all');
  const [tempFilterLeagueTab, setTempFilterLeagueTab] = useState('K1');

  const openFilterModal = () => {
    setTempViewMode(viewMode);
    setTempFilterOutcome(filterOutcome);
    setTempFilterTeam(filterTeam);
    setTempFilterLeagueTab(filterLeagueTab);
    setFilterVisible(true);
  };

  useEffect(() => {
    if (focusedLogId) {
      const matchedLog = logs.find((l) => l.id === focusedLogId);
      if (matchedLog) {
        setSelectedLog(matchedLog);
      }
      if (clearFocusedLogId) {
        clearFocusedLogId();
      }
    }
  }, [focusedLogId, logs]);

  useEffect(() => {
    if (selectedLog === null) {
      setMenuVisible(false);
    }
  }, [selectedLog]);

  const activeColors = Colors[theme];

  // Filter & Sort Logic
  const getFilteredLogs = () => {
    let result = [...logs];

    // 1. Team Filter
    if (filterTeam !== 'all') {
      result = result.filter(
        (log) => log.homeTeam === filterTeam || log.awayTeam === filterTeam
      );
    }

    // 2. Outcome Filter
    if (filterOutcome !== 'all') {
      result = result.filter((log) => {
        const outcome = calculateOutcome(log, myTeam);
        if (filterOutcome === 'win') return outcome === '승';
        if (filterOutcome === 'draw') return outcome === '무';
        if (filterOutcome === 'lose') return outcome === '패';
        return true;
      });
    }

    // 3. Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return result;
  };

  const filteredLogs = getFilteredLogs();
  const monthRecords = React.useMemo(() => {
    const map = {};
    filteredLogs.forEach((l) => {
      const key = (l.date || '').slice(0, 7);
      if (!map[key]) map[key] = { w: 0, d: 0, l: 0 };
      const o = calculateOutcome(l, myTeam);
      if (o === '승') map[key].w++; else if (o === '패') map[key].l++; else map[key].d++;
    });
    return map;
  }, [filteredLogs, myTeam]);

  const isDark = theme === 'dark';
  const activeColor = isDark ? activeColors.brandRed : activeColors.brandNavy;
  const activeTintBg = isDark ? 'rgba(238, 50, 36, 0.15)' : 'rgba(0, 28, 72, 0.06)';
  const activeTextColor = isDark ? '#ffffff' : activeColors.brandNavy;

  const handleCardClick = (log) => {
    setSelectedLog(log);
  };

  const handleDelete = (logId) => {
    onDeleteLog(logId);
    setSelectedLog(null);
  };

  const handleDeleteConfirm = (logId) => {
    showAlert(
      '일지 삭제',
      '정말로 이 직관일지를 삭제하시겠습니까?',
      [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => handleDelete(logId) }
      ]
    );
  };

  // Flattened team choices for drop-down filter
  const allTeams = [...LEAGUE_TEAMS.K1, ...LEAGUE_TEAMS.K2];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      {/* List Header Filter bar */}
      <View style={[styles.filterBar, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
        <TouchableOpacity accessibilityRole="button" hitSlop={6} accessibilityLabel="필터"
          style={styles.iconOnlyBtn}
          onPress={openFilterModal}
          activeOpacity={0.7}
        >
          <Ionicons name="filter-outline" size={20} color={activeColors.textBody} />
        </TouchableOpacity>

        {/* Quick Sorting Toggle Button (Text + Icon, borderless) */}
        <TouchableOpacity
          onPress={() => setSortOrder(sortOrder === 'newest' ? 'oldest' : 'newest')}
          style={[styles.sortTextBtn, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
          activeOpacity={0.7}
        >
          <Text style={{ color: activeColors.textBody, fontSize: 11.5, fontWeight: '800' }}>
            {sortOrder === 'newest' ? '최신순' : '오래된순'}
          </Text>
          <Ionicons
            name={sortOrder === 'newest' ? 'arrow-down-outline' : 'arrow-up-outline'}
            size={13}
            color={activeColors.textBody}
          />
        </TouchableOpacity>
      </View>


      {/* Virtualized: a season of diaries should not all be laid out at once. */}
      <FlatList
        data={filteredLogs}
        keyExtractor={(log) => log.id}
        contentContainerStyle={styles.scrollContainer}
        initialNumToRender={5}
        windowSize={7}
        ListEmptyComponent={(
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
              기록된 직관일지가 없습니다. {'\n'}첫 번째 일지를 남겨보세요!
            </Text>
            <TouchableOpacity
              style={[styles.writeBtn, { backgroundColor: activeColors.brandNavy }]}
              onPress={() => onOpenWriteForm()}
            >
              <Text style={styles.writeBtnText}>첫 직관 등록하기</Text>
            </TouchableOpacity>
          </View>
        )}
        renderItem={({ item: log, index: logIndex }) => <FadeInUp index={logIndex}>{(() => {
            const outcome = calculateOutcome(log, myTeam);

            if (viewMode === 'simplified') {
              // Simplified View mode (Image 1 layout)
              const cleanDate = log.date.substring(2).replace(/-/g, '.');
              return (
                <TouchableOpacity
                  key={log.id}
                  style={[styles.simplifiedCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                  onPress={() => handleCardClick(log)}
                  activeOpacity={0.7}
                >
                  {/* Left part: Date and Place */}
                  <View style={styles.simLeftCol}>
                    <Text style={[styles.simDateText, { color: activeColors.brandNavy }]}>{cleanDate}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 }}>
                      <Ionicons name="location" size={10} color="#EE3224" />
                      <Text style={[styles.simStadiumText, { color: activeColors.textMuted }]} numberOfLines={1}>
                        {log.stadium.replace('월드컵경기장', ' W').replace('축구경기장', ' 축구장')}
                      </Text>
                    </View>
                  </View>

                  {/* Vertical Line */}
                  <View style={[styles.simVerticalLine, { backgroundColor: activeColors.borderColor }]} />

                  {/* Center part: Teams & logos matchup */}
                  <View style={styles.simCenterCol}>
                    <Text style={[styles.simTeamText, { color: activeColors.textBody, textAlign: 'right' }]} numberOfLines={1}>
                      {log.homeTeam.replace(' FC', '').substring(0, 4)}
                    </Text>
                    <TeamBadge teamName={log.homeTeam} size={15} />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: activeColors.textMuted }}>VS</Text>
                    <TeamBadge teamName={log.awayTeam} size={15} />
                    <Text style={[styles.simTeamText, { color: activeColors.textBody }]} numberOfLines={1}>
                      {log.awayTeam.replace(' FC', '').substring(0, 4)}
                    </Text>
                  </View>

                  {/* Right part: Score and Rating stars */}
                  <View style={styles.simRightCol}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.simScoreText, { color: activeColor }]}>
                        {log.homeScore}:{log.awayScore}
                      </Text>
                      <View style={[
                        styles.simOutcomeBadge,
                        outcome === '승' ? { backgroundColor: '#10B981' } : outcome === '패' ? { backgroundColor: '#EE3224' } : { backgroundColor: '#64748B' }
                      ]}>
                        <Text style={styles.simOutcomeBadgeText}>{outcome}</Text>
                      </View>
                    </View>
                    <Text style={[styles.simStarsText, { color: activeColor }]}>⭐ {log.rating}</Text>
                  </View>
                </TouchableOpacity>
              );
            }

            if (viewMode === 'feed') {
              // Feed View (Instagram-style - Image 2 layout)
              const isWin = outcome === '승';
              const isLose = outcome === '패';
              return (
                <TouchableOpacity
                  key={log.id}
                  style={[styles.feedCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                  onPress={() => handleCardClick(log)}
                  activeOpacity={0.8}
                >
                  {/* Photo (Square aspect ratio 1:1) - slideshow when the log has multiple photos */}
                  <View style={styles.feedPhotoContainer}>
                    {(() => {
                      const photoList = log.photos && log.photos.length > 0
                        ? log.photos
                        : (log.photo ? [log.photo] : []);
                      if (photoList.length === 0) {
                        return (
                          <View style={[styles.feedPhotoPlaceholder, { backgroundColor: isDark ? activeColors.brandRed : '#001C48' }]}>
                            <Ionicons name="football-outline" size={40} color="rgba(255,255,255,0.2)" />
                            <Text style={styles.feedPlaceholderText}>⚽ 직관의 순간</Text>
                          </View>
                        );
                      }
                      const safeIndex = Math.min(feedPhotoIndex[log.id] || 0, photoList.length - 1);
                      return (
                        <>
                          <Image source={{ uri: photoList[safeIndex] }} style={styles.feedImage} />
                          {photoList.length > 1 && (
                            <>
                              <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전"
                                style={[styles.feedPhotoNavBtn, styles.feedPhotoNavBtnLeft]}
                                onPress={(e) => {
                                  // Stop the press from bubbling to the card's onPress (RN Web
                                  // dispatches nested Touchables as real DOM clicks, which bubble
                                  // unlike native's exclusive gesture responder) - without this,
                                  // tapping the arrow also opens the diary detail behind it.
                                  e.stopPropagation && e.stopPropagation();
                                  setFeedPhotoIndex((prev) => ({
                                    ...prev,
                                    [log.id]: (safeIndex - 1 + photoList.length) % photoList.length,
                                  }));
                                }}
                                activeOpacity={0.7}
                              >
                                <Ionicons name="chevron-back" size={16} color="#ffffff" />
                              </TouchableOpacity>
                              <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음"
                                style={[styles.feedPhotoNavBtn, styles.feedPhotoNavBtnRight]}
                                onPress={(e) => {
                                  e.stopPropagation && e.stopPropagation();
                                  setFeedPhotoIndex((prev) => ({
                                    ...prev,
                                    [log.id]: (safeIndex + 1) % photoList.length,
                                  }));
                                }}
                                activeOpacity={0.7}
                              >
                                <Ionicons name="chevron-forward" size={16} color="#ffffff" />
                              </TouchableOpacity>
                              <View style={styles.feedPhotoDotsRow}>
                                {photoList.map((_, i) => (
                                  <View key={i} style={[styles.feedPhotoDot, i === safeIndex && styles.feedPhotoDotActive]} />
                                ))}
                              </View>
                            </>
                          )}
                        </>
                      );
                    })()}
                  </View>

                  <View style={styles.feedBodyContainer}>
                    {/* Outcome Badge */}
                    <View style={[
                      styles.feedOutcomeBadge,
                      isWin ? { backgroundColor: '#10B981' } : isLose ? { backgroundColor: '#EE3224' } : { backgroundColor: '#64748B' }
                    ]}>
                      <Text style={styles.feedOutcomeText}>
                        {isWin ? '승리' : isLose ? '패배' : '무승부'}
                      </Text>
                    </View>

                    {/* Matchup row */}
                    <View style={styles.feedMatchupRow}>
                      <TeamBadge teamName={log.homeTeam} size={18} />
                      <Text style={[styles.feedMatchupText, { color: activeColors.textBody }]} numberOfLines={1}>
                        {log.homeTeam} {log.homeScore} VS {log.awayScore} {log.awayTeam}
                      </Text>
                      <TeamBadge teamName={log.awayTeam} size={18} />
                    </View>

                    {/* Meta location/date */}
                    <Text style={[styles.feedMetaText, { color: activeColors.textMuted }]}>
                      {log.date} | {log.stadium}
                    </Text>

                    {/* Review text box */}
                    <View style={[styles.feedThoughtsBox, { backgroundColor: activeColors.bgTag }]}>
                      <Text style={[styles.feedThoughtsText, { color: activeColors.textBody }]} numberOfLines={3}>
                        {log.review || '작성된 소감이 없습니다.'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }

            // Ticket view: one stub per game, grouped by month. A photo is a
            // thumbnail on the end, so a game without one leaves no hole.
            if (viewMode === 'ticket') {
              const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
              const line = activeColors.borderColor;
              const month = (log.date || '').slice(0, 7);
              const prev = filteredLogs[logIndex - 1];
              const showMonth = !prev || (prev.date || '').slice(0, 7) !== month;
              const rec = monthRecords[month] || { w: 0, d: 0, l: 0 };
              const recText = [rec.w && `${rec.w}승`, rec.d && `${rec.d}무`, rec.l && `${rec.l}패`].filter(Boolean).join(' ');
              const thisYear = String(new Date().getFullYear());
              const monthLabel = month.slice(0, 4) === thisYear ? `${Number(month.slice(5))}월` : `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
              const d = new Date(log.date);
              const weekday = Number.isNaN(d.getTime()) ? '' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
              const mine = myTeam === log.homeTeam ? 'home' : myTeam === log.awayTeam ? 'away' : null;
              const title = mine ? `vs ${mine === 'home' ? log.awayTeam : log.homeTeam}` : `${log.homeTeam} vs ${log.awayTeam}`;
              const score = mine === 'away' ? `${log.awayScore} : ${log.homeScore}` : `${log.homeScore} : ${log.awayScore}`;
              const pill = outcome === '승'
                ? { t: '승', bg: ink, fg: isDark ? '#0E1116' : '#FFFFFF' }
                : outcome === '패'
                  ? { t: '패', bg: isDark ? 'rgba(240, 68, 56, 0.18)' : '#FEF3F2', fg: isDark ? '#FDA29B' : '#B42318' }
                  : { t: '무', bg: activeColors.bgTag, fg: activeColors.textBody };
              const thumb = (log.photos && log.photos[0]) || log.photo || null;
              return (
                <View>
                  {showMonth && (
                    <View style={styles.tlMonth}>
                      <Text style={[styles.tlMonthText, { color: ink }]}>{monthLabel}</Text>
                      <Text style={[styles.tlMonthRec, { color: activeColors.textMuted }]}>{recText}</Text>
                    </View>
                  )}
                  <PressableScale
                    onPress={() => handleCardClick(log)}
                    scaleTo={0.98}
                    style={[styles.tl, { backgroundColor: activeColors.bgCard, borderColor: line }]}
                    accessibilityLabel={`${log.date} ${title} ${score} ${pill.t}`}
                  >
                    <View style={styles.tlStub}>
                      <Text style={[styles.tlDay, { color: ink }]}>{(log.date || '').slice(8, 10)}</Text>
                      <Text style={[styles.tlWeekday, { color: activeColors.textMuted }]}>{weekday}</Text>
                    </View>
                    <View style={styles.tlPerf}>
                      <View style={[styles.tlPerfLine, { borderColor: line }]} />
                    </View>
                    <View style={styles.tlMain}>
                      <View style={styles.tlRow}>
                        <Text style={[styles.tlTitle, { color: activeColors.textBody }]} numberOfLines={1}>{title}</Text>
                        <View style={[styles.tlPill, { backgroundColor: pill.bg }]}>
                          <Text style={[styles.tlPillText, { color: pill.fg }]}>{pill.t}</Text>
                        </View>
                      </View>
                      <View style={styles.tlRow}>
                        <Text style={[styles.tlScore, { color: ink }]}>{score}</Text>
                        <Text style={styles.photoCardStars}>
                          {'★'.repeat(log.rating || 0)}<Text style={{ color: line }}>{'★'.repeat(5 - (log.rating || 0))}</Text>
                        </Text>
                      </View>
                      {log.stadium ? <Text style={[styles.tlMeta, { color: activeColors.textMuted }]} numberOfLines={1}>{log.stadium}</Text> : null}
                    </View>
                    {thumb && <Image source={{ uri: thumb }} style={styles.tlThumb} />}
                  </PressableScale>
                </View>
              );
            }

            // 'large' view: the DiaryCard photo card component.
            const cardPhotos = log.photos && log.photos.length > 0 ? log.photos : (log.photo ? [log.photo] : []);
            const badge = outcome === '승'
              ? { bg: '#0B1F45', ink: '#FFFFFF', text: '승리' }
              : outcome === '패' ? { bg: '#B42318', ink: '#FFFFFF', text: '패배' } : { bg: '#FFFFFF', ink: '#0B1F45', text: '무승부' };
            return (
              <PressableScale
                onPress={() => handleCardClick(log)}
                scaleTo={0.97}
                style={[styles.photoCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                accessibilityLabel={`${log.homeTeam} 대 ${log.awayTeam} ${log.homeScore} 대 ${log.awayScore}, ${badge.text}, ${log.date}`}
              >
                <View style={[styles.photoCardImage, { backgroundColor: activeColors.bgTag }]}>
                  {cardPhotos[0] ? (
                    <Image source={{ uri: cardPhotos[0] }} style={styles.photoCardImg} />
                  ) : (
                    <View style={styles.photoCardEmpty}>
                      <Ionicons name="image-outline" size={26} color={activeColors.textMuted} />
                      <Text style={[styles.photoCardEmptyText, { color: activeColors.textMuted }]}>사진 없는 직관</Text>
                    </View>
                  )}
                  <View style={[styles.photoCardBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.photoCardBadgeText, { color: badge.ink }]}>{badge.text}</Text>
                  </View>
                  {cardPhotos.length > 1 && (
                    <View style={styles.photoCardCount}>
                      <Ionicons name="images-outline" size={12} color="#FFFFFF" />
                      <Text style={styles.photoCardCountText}>{cardPhotos.length}</Text>
                    </View>
                  )}
                </View>
                <View style={styles.photoCardBody}>
                  <View style={styles.photoCardRow}>
                    <Text style={[styles.photoCardTitle, { color: isDark ? '#F2F4F7' : '#0B1F45' }]} numberOfLines={1}>{log.homeTeam} vs {log.awayTeam}</Text>
                    <Text style={[styles.photoCardScore, { color: isDark ? '#F2F4F7' : '#0B1F45' }]}>{log.homeScore} : {log.awayScore}</Text>
                  </View>
                  <View style={styles.photoCardRow}>
                    <Text style={[styles.photoCardMeta, { color: activeColors.textMuted }]} numberOfLines={1}>{log.date.replace(/-/g, '.')} · {log.stadium}</Text>
                    <Text style={styles.photoCardStars} accessibilityLabel={`평점 ${log.rating}점`}>
                      {'★'.repeat(log.rating || 0)}<Text style={{ color: activeColors.borderColor }}>{'★'.repeat(5 - (log.rating || 0))}</Text>
                    </Text>
                  </View>
                </View>
              </PressableScale>
            );
          })()}</FadeInUp>}
      />

      {/* 1. Filter Settings modal sheet */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={filterVisible}
        onRequestClose={() => setFilterVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setFilterVisible(false)}
        >
          <TouchableWithoutFeedback>
            <Animated.View
              style={[styles.modalSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: filterTranslateY }] }]}
            >
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 }} {...filterPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>직관일지 필터</Text>

            {/* 1. View Mode Settings */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterLabel, { color: activeColors.textBody }]}>보기 모드 설정</Text>
              <View style={styles.chipsRow}>
                {[
                  { key: 'ticket', label: '티켓', icon: 'ticket-outline' },
                  { key: 'large', label: '사진 크게', icon: 'albums-outline' },
                  { key: 'simplified', label: '간단모드', icon: 'list-outline' },
                  { key: 'feed', label: '피드모드', icon: 'images-outline' }
                ].map((modeOpt) => {
                  const isActive = tempViewMode === modeOpt.key;
                  const chipColor = isActive
                    ? (isDark ? activeColors.brandRed : activeColors.brandNavy)
                    : activeColors.textBody;
                  return (
                    <TouchableOpacity
                      key={modeOpt.key}
                      style={[
                        styles.chipBtn,
                        styles.chipBtnWithIcon,
                        { borderColor: activeColors.borderColor },
                        isActive && {
                          borderColor: isDark ? activeColors.brandRed : activeColors.brandNavy,
                          backgroundColor: isDark ? 'rgba(238, 50, 36, 0.1)' : 'rgba(0, 71, 160, 0.1)',
                        }
                      ]}
                      onPress={() => setTempViewMode(modeOpt.key)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name={modeOpt.icon} size={14} color={chipColor} />
                      <Text style={[styles.chipText, { color: chipColor }]}>
                        {modeOpt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 2. Outcome Filter Chips */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterLabel, { color: activeColors.textBody }]}>경기 결과 필터</Text>
              <View style={styles.chipsRow}>
                {[
                  { key: 'all', label: '전체 결과' },
                  { key: '승', label: '승리' },
                  { key: '무', label: '무승부' },
                  { key: '패', label: '패배' }
                ].map((outOpt) => {
                  const isActive = tempFilterOutcome === outOpt.key;
                  return (
                    <TouchableOpacity
                      key={outOpt.key}
                      style={[
                        styles.chipBtn,
                        { borderColor: activeColors.borderColor },
                        isActive && {
                          borderColor: isDark ? activeColors.brandRed : activeColors.brandNavy,
                          backgroundColor: isDark ? 'rgba(238, 50, 36, 0.1)' : 'rgba(0, 71, 160, 0.1)',
                        }
                      ]}
                      onPress={() => setTempFilterOutcome(outOpt.key)}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.chipText,
                        { color: activeColors.textBody },
                        isActive && { color: isDark ? activeColors.brandRed : activeColors.brandNavy }
                      ]}>
                        {outOpt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 3. Team Filter selector (Convenient division tabs & 3-column grid) */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterLabel, { color: activeColors.textBody, marginBottom: 10 }]}>특정 구단 필터</Text>
              
              {/* League tabs inside filter */}
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                <TouchableOpacity
                  style={[
                    styles.leagueSubTab,
                    tempFilterLeagueTab === 'K1' ? {
                      borderColor: activeColor,
                      borderWidth: 1.5,
                      backgroundColor: activeTintBg
                    } : {
                      borderColor: activeColors.borderColor,
                      borderWidth: 1,
                      backgroundColor: activeColors.bgTag
                    }
                  ]}
                  onPress={() => setTempFilterLeagueTab('K1')}
                >
                  <Text style={[styles.leagueSubTabText, { color: tempFilterLeagueTab === 'K1' ? activeTextColor : activeColors.textBody }]}>
                    K리그 1
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.leagueSubTab,
                    tempFilterLeagueTab === 'K2' ? {
                      borderColor: activeColor,
                      borderWidth: 1.5,
                      backgroundColor: activeTintBg
                    } : {
                      borderColor: activeColors.borderColor,
                      borderWidth: 1,
                      backgroundColor: activeColors.bgTag
                    }
                  ]}
                  onPress={() => setTempFilterLeagueTab('K2')}
                >
                  <Text style={[styles.leagueSubTabText, { color: tempFilterLeagueTab === 'K2' ? activeTextColor : activeColors.textBody }]}>
                    K리그 2
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 3-Column Team Grid */}
              <View style={styles.teamFilterGrid}>
                {['전체', ...LEAGUE_TEAMS[tempFilterLeagueTab]].map((teamName) => {
                  const isAll = teamName === '전체';
                  const isActive = isAll ? tempFilterTeam === 'all' : tempFilterTeam === teamName;
                  return (
                    <TouchableOpacity
                      key={teamName}
                      style={[
                        styles.teamFilterGridCell,
                        isActive ? {
                          borderColor: activeColor,
                          borderWidth: 1.5,
                          backgroundColor: activeTintBg
                        } : {
                          borderColor: activeColors.borderColor,
                          borderWidth: 1,
                          backgroundColor: activeColors.bgTag
                        }
                      ]}
                      onPress={() => {
                        setTempFilterTeam(isAll ? 'all' : teamName);
                      }}
                    >
                      {!isAll && <TeamBadge teamName={teamName} size={13} />}
                      <Text style={[
                        styles.teamFilterGridCellText,
                        { color: isActive ? activeTextColor : activeColors.textBody },
                        isAll && { textAlign: 'center', fontWeight: '900', flex: 1 }
                      ]} numberOfLines={1}>
                        {isAll ? '전체' : teamName.replace(' FC', '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* 4. Filter Reset and Apply Buttons */}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 15 }}>
              <TouchableOpacity
                style={[
                  styles.filterResetBtn,
                  { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgApp }
                ]}
                onPress={() => {
                  setTempViewMode('large');
                  setTempFilterOutcome('all');
                  setTempFilterTeam('all');
                  setTempFilterLeagueTab('K1');
                }}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterResetBtnText, { color: isDark ? '#ffffff' : activeColors.textMuted }]}>
                  초기화
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.filterApplyBtn,
                  { backgroundColor: activeColor }
                ]}
                onPress={() => {
                  setViewMode(tempViewMode);
                  storage.setItem(VIEW_MODE_KEY, tempViewMode);
                  setFilterOutcome(tempFilterOutcome);
                  setFilterTeam(tempFilterTeam);
                  setFilterLeagueTab(tempFilterLeagueTab);
                  setFilterVisible(false);
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.filterApplyBtnText}>
                  필터 적용하기
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>

      {/* 2. Diary Detail View modal sheet */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={selectedLog !== null}
        onRequestClose={() => setSelectedLog(null)}
      >
        <View style={[styles.detailOverlay, { backgroundColor: activeColors.bgBody }]}>
          <SafeAreaView style={[webContentWidth, { flex: 1 }]}>
            {selectedLog && (
              <View style={{ flex: 1 }}>
                {/* Header Row */}
                <View style={[styles.detailHeader, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="뒤로 가기"
                    onPress={() => setSelectedLog(null)}
                    style={styles.detailHeaderBtn}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="arrow-back" size={22} color={activeColors.textBody} />
                  </TouchableOpacity>
                  <Text style={[styles.detailHeaderTitle, { color: activeColors.textBody }]}>직관 일지</Text>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="더보기"
                    onPress={() => setMenuVisible(!menuVisible)}
                    style={styles.detailHeaderBtn}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="ellipsis-vertical" size={22} color={activeColors.textBody} />
                  </TouchableOpacity>
                </View>

                {menuVisible && (
                  <View style={[styles.menuDropdown, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                    <TouchableOpacity
                      style={[styles.menuItem, { borderBottomWidth: 1, borderBottomColor: activeColors.borderColor }]}
                      onPress={() => {
                        setMenuVisible(false);
                        setSelectedLog(null);
                        if (onEditLog) {
                          onEditLog(selectedLog);
                        }
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="create-outline" size={16} color={activeColors.textBody} style={{ marginRight: 8 }} />
                      <Text style={[styles.menuItemText, { color: activeColors.textBody }]}>수정</Text>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={styles.menuItem}
                      onPress={() => {
                        setMenuVisible(false);
                        handleDeleteConfirm(selectedLog.id);
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="trash-outline" size={16} color={activeColors.brandRed} style={{ marginRight: 8 }} />
                      <Text style={[styles.menuItemText, { color: activeColors.brandRed }]}>삭제</Text>
                    </TouchableOpacity>
                  </View>
                )}

                <ScrollView contentContainerStyle={styles.detailScrollContent}>
                  {/* Photo Display Card - slideshow with < > nav when the log has multiple photos */}
                  {(() => {
                    const photoList = selectedLog.photos && selectedLog.photos.length > 0
                      ? selectedLog.photos
                      : (selectedLog.photo ? [selectedLog.photo] : []);
                    if (photoList.length === 0) return null;
                    const safeIndex = Math.min(photoIndex, photoList.length - 1);
                    return (
                      <View style={[styles.detailPhotoCard, { borderColor: activeColors.borderColor }]}>
                        <Image source={{ uri: photoList[safeIndex] }} style={styles.detailCardImage} />
                        {photoList.length > 1 && (
                          <>
                            <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전"
                              style={[styles.photoNavBtn, styles.photoNavBtnLeft]}
                              onPress={() => setPhotoIndex((prev) => (prev - 1 + photoList.length) % photoList.length)}
                              activeOpacity={0.7}
                            >
                              <Ionicons name="chevron-back" size={20} color="#ffffff" />
                            </TouchableOpacity>
                            <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음"
                              style={[styles.photoNavBtn, styles.photoNavBtnRight]}
                              onPress={() => setPhotoIndex((prev) => (prev + 1) % photoList.length)}
                              activeOpacity={0.7}
                            >
                              <Ionicons name="chevron-forward" size={20} color="#ffffff" />
                            </TouchableOpacity>
                            <View style={styles.photoDotsRow}>
                              {photoList.map((_, i) => (
                                <View key={i} style={[styles.photoDot, i === safeIndex && styles.photoDotActive]} />
                              ))}
                            </View>
                          </>
                        )}
                      </View>
                    );
                  })()}

                  {/* Ticket, then what the user wrote in body type, then the receipt. */}
                  {(() => {
                    const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
                    const outcome = calculateOutcome(selectedLog, myTeam);
                    const result = outcome === '승'
                      ? { label: '승리', bg: ink, fg: isDark ? '#0E1116' : '#FFFFFF' }
                      : outcome === '패'
                        ? { label: '패배', bg: isDark ? 'rgba(240, 68, 56, 0.18)' : '#FEF3F2', fg: isDark ? '#FDA29B' : '#B42318' }
                        : { label: '무승부', bg: activeColors.bgTag, fg: activeColors.textBody };
                    const date = new Date(selectedLog.date);
                    // Stored values carry a leading emoji (e.g. "☀️맑음"); show the words.
                    const plain = (value) => (value || '').replace(/^[^\p{L}\p{N}]+/u, '');
                    const referee = selectedLog.refereeScore !== undefined && selectedLog.refereeScore !== null
                      ? getRefereeStatus(selectedLog.refereeScore)
                      : null;
                    const wornGoods = goodsLogLinks
                      .filter((l) => l.diary_log_id === selectedLog.id)
                      .map((l) => goods.find((g) => g.id === l.goods_id))
                      .filter(Boolean);
                    const logExpenses = expenses.filter((e) => e.matchId === selectedLog.id);
                    const totalSpent = logExpenses.reduce((acc, curr) => acc + curr.amount, 0);
                    const categoryLabel = { ticket: '티켓', food: '식음료', transport: '교통', goods: '굿즈' };
                    const hasPhoto = (selectedLog.photos && selectedLog.photos.length > 0) || !!selectedLog.photo;
                    const muted = activeColors.textMuted;
                    const line = activeColors.borderColor;
                    const league = LEAGUE_TEAMS.K1.includes(selectedLog.homeTeam) ? 'K리그1'
                      : LEAGUE_TEAMS.K2.includes(selectedLog.homeTeam) ? 'K리그2' : 'K리그';
                    const side = myTeam === selectedLog.homeTeam ? '홈' : myTeam === selectedLog.awayTeam ? '원정' : '';
                    const shortDate = Number.isNaN(date.getTime())
                      ? selectedLog.date
                      : `${selectedLog.date.slice(5).replace('-', '.')} ${['일', '월', '화', '수', '목', '금', '토'][date.getDay()]}`;
                    const dashes = (color) => (
                      <Text numberOfLines={1} ellipsizeMode="clip" style={[styles.tkDash, { color }]}>{'- '.repeat(80)}</Text>
                    );
                    const field = (label, value, wide) => (
                      <View key={label} style={[styles.tkField, wide && styles.tkFieldWide]}>
                        <Text style={[styles.tkLabel, { color: muted }]}>{label}</Text>
                        {typeof value === 'string'
                          ? <Text style={[styles.tkValue, { color: ink }]} numberOfLines={2}>{value}</Text>
                          : value}
                      </View>
                    );
                    return (
                      <>
                        {/* The record as an admission ticket: the match above the
                            perforation, the day's details on the stub below. */}
                        <View style={[styles.tk, hasPhoto && styles.tkAttached, { backgroundColor: activeColors.bgCard, borderColor: line }]}>
                          <View style={styles.tkTop}>
                            <View style={styles.tkHead}>
                              <Text style={[styles.tkLeague, { color: muted }]}>{league}{side ? ` · ${side}` : ''}</Text>
                              <View style={[styles.dResult, { backgroundColor: result.bg }]}>
                                <Text style={[styles.dResultText, { color: result.fg }]}>{result.label}</Text>
                              </View>
                            </View>
                            <View style={styles.dScoreRow}>
                              <View style={styles.dTeam}>
                                <TeamBadge teamName={selectedLog.homeTeam} size={40} />
                                <Text style={[styles.dTeamName, { color: activeColors.textBody }]} numberOfLines={2}>{selectedLog.homeTeam}</Text>
                              </View>
                              <Text style={[styles.dScore, { color: ink }]}>{selectedLog.homeScore} : {selectedLog.awayScore}</Text>
                              <View style={styles.dTeam}>
                                <TeamBadge teamName={selectedLog.awayTeam} size={40} />
                                <Text style={[styles.dTeamName, { color: activeColors.textBody }]} numberOfLines={2}>{selectedLog.awayTeam}</Text>
                              </View>
                            </View>
                          </View>

                          <View style={styles.tkCut}>
                            <View style={[styles.tkNotch, { left: -12, backgroundColor: activeColors.bgBody, borderColor: line }]} />
                            {dashes(line)}
                            <View style={[styles.tkNotch, { right: -12, backgroundColor: activeColors.bgBody, borderColor: line }]} />
                          </View>

                          <View style={styles.tkGrid}>
                            {field('날짜', shortDate)}
                            {field('함께', selectedLog.companion || '혼관')}
                            {field('날씨', plain(selectedLog.weather) || '맑음')}
                            {field('경기장', selectedLog.stadium || '-', true)}
                            {field('별점', (
                              <View style={styles.dStars} accessibilityLabel={`별점 ${selectedLog.rating}점`}>
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Ionicons key={i} name="star" size={16} color={i < selectedLog.rating ? Accent.orange : line} />
                                ))}
                              </View>
                            ))}
                            {referee && (
                              <View style={[styles.tkField, styles.tkFieldFull]}>
                                <Text style={[styles.tkLabel, { color: muted }]}>심판 판정</Text>
                                <Text style={[styles.tkValue, { color: ink }]}>{selectedLog.refereeScore}점 · {plain(referee.text)}</Text>
                              </View>
                            )}
                            {wornGoods.length > 0 && (
                              <View style={[styles.tkField, styles.tkFieldFull]}>
                                <Text style={[styles.tkLabel, { color: muted }]}>착용한 굿즈</Text>
                                <Text style={[styles.tkValue, { color: ink }]}>{wornGoods.map((g) => g.name).join(', ')}</Text>
                              </View>
                            )}
                          </View>
                        </View>

                        <View style={styles.dReview}>
                          {selectedLog.review ? (
                            <Text style={[styles.dReviewText, { color: activeColors.textBody }]}>{selectedLog.review}</Text>
                          ) : (
                            <TouchableOpacity
                              style={[styles.tkWrite, { borderColor: line }]}
                              onPress={() => { setSelectedLog(null); if (onEditLog) onEditLog(selectedLog); }}
                              activeOpacity={0.7}
                              accessibilityRole="button"
                            >
                              <Ionicons name="create-outline" size={16} color={muted} />
                              <Text style={[styles.tkWriteText, { color: muted }]}>그날의 소감 남기기</Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        {logExpenses.length > 0 && (
                          <View style={[styles.rc, { backgroundColor: activeColors.bgCard, borderColor: line }]}>
                            <Text style={[styles.rcTitle, { color: muted }]}>이날의 영수증</Text>
                            {dashes(line)}
                            {logExpenses.map((e) => (
                              <View key={e.id} style={styles.rcRow}>
                                <Text style={[styles.rcLabel, { color: activeColors.textBody }]} numberOfLines={1}>
                                  {categoryLabel[e.category] || '기타'}{e.memo ? ` · ${e.memo}` : ''}
                                </Text>
                                <Text style={[styles.rcText, { color: activeColors.textBody }]}>{e.amount.toLocaleString('ko-KR')}</Text>
                              </View>
                            ))}
                            {dashes(line)}
                            <View style={styles.rcRow}>
                              <Text style={[styles.rcLabel, styles.rcTotal, { color: ink }]}>합계</Text>
                              <Text style={[styles.rcText, styles.rcTotal, { color: ink }]}>{formatWon(totalSpent)}</Text>
                            </View>
                          </View>
                        )}
                      </>
                    );
                  })()}
                </ScrollView>
              </View>
            )}
          </SafeAreaView>
        </View>
      </Modal>
      {/* Floating Action Button for writing new log */}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="일지 쓰기"
        style={[
          styles.fabBtn,
          {
            backgroundColor: theme === 'dark' ? activeColors.brandRed : activeColors.brandNavy,
          }
        ]}
        onPress={() => onOpenWriteForm()}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={32} color="#ffffff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const redesign = {
  scrollContainer: { padding: 16, paddingBottom: 96 },
  teamFilterChip: { borderRadius: 999, minHeight: 34 },
  diaryCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0, padding: 16, marginBottom: 10 },
  outcomeBadge: { borderRadius: 6 },
  listScoreBox: { borderRadius: 10 },
  simplifiedCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0 },
  simOutcomeBadge: { borderRadius: 6 },
  feedCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0, overflow: 'hidden', marginBottom: 12 },
  feedOutcomeBadge: { borderRadius: 6 },
  feedThoughtsBox: { borderRadius: 12 },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalHeaderDrag: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD' },
  chipBtn: { borderRadius: 999, minHeight: 36 },
  filterApplyBtn: { borderRadius: 14, minHeight: 52 },
  filterResetBtn: { borderRadius: 14, minHeight: 52 },
  detailCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0 },
  tk: { borderWidth: 1, borderRadius: 18, overflow: 'hidden', marginTop: 4 },
  tkTop: { padding: 18, paddingBottom: 16, gap: 14 },
  tkHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tkLeague: { fontSize: 13, fontWeight: '700' },
  tkCut: { height: 20, justifyContent: 'center', paddingHorizontal: 14 },
  tkNotch: { position: 'absolute', top: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 1 },
  tkDash: { fontSize: 12, letterSpacing: 1, lineHeight: 14 },
  tkGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 18, paddingTop: 8, paddingBottom: 14 },
  tkField: { width: '33.33%', paddingVertical: 8, paddingRight: 8, gap: 4 },
  tkFieldWide: { width: '66.66%' },
  tkFieldFull: { width: '100%' },
  tkLabel: { fontSize: 12, fontWeight: '700' },
  tkValue: { fontSize: 15, fontWeight: '800' },
  tkWrite: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, borderWidth: 1, borderStyle: 'dashed', borderRadius: 14 },
  tkWriteText: { fontSize: 14, fontWeight: '700' },
  rc: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12 },
  rcTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center', letterSpacing: 2, marginBottom: 4 },
  rcLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  rcRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  rcText: { fontSize: 13, fontFamily: 'monospace', fontVariant: ['tabular-nums'] },
  rcTotal: { fontSize: 15, fontWeight: '900' },
  dMeta: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  dScoreRow: { flexDirection: 'row', alignItems: 'center' },
  dTeam: { flex: 1, alignItems: 'center', gap: 8 },
  dTeamName: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  dScoreCol: { alignItems: 'center', gap: 8, paddingHorizontal: 8 },
  dScore: { fontSize: 40, fontWeight: '900', letterSpacing: -1, fontVariant: ['tabular-nums'], lineHeight: 46 },
  dResult: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  dResultText: { fontSize: 13, fontWeight: '800' },
  dReview: { paddingTop: 18, paddingBottom: 18, paddingHorizontal: 4 },
  dReviewText: { fontSize: 16, lineHeight: 26, fontWeight: '500' },
  dReviewEmpty: { fontSize: 14, fontWeight: '600' },
  dGroup: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, marginBottom: 12 },
  dRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 52, paddingVertical: 12 },
  dRowLabel: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  dRowValue: { fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right' },
  dStars: { flexDirection: 'row', gap: 2 },
  dGroupTitle: { fontSize: 15, fontWeight: '800' },
  dTotal: { fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  dAmount: { fontVariant: ['tabular-nums'] },
  detailPhotoCard: { borderWidth: 1, borderBottomWidth: 0, borderRadius: 18, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, overflow: 'hidden', marginBottom: 0, marginTop: 4, height: 200, elevation: 0, shadowOpacity: 0 },
  tkAttached: { marginTop: 0, borderTopLeftRadius: 0, borderTopRightRadius: 0 },
  detailOutcomeBadge: { borderRadius: 6 },
  writeBtn: { borderRadius: 14, minHeight: 52 },
  photoCard: { borderWidth: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  tlMonth: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 12, paddingBottom: 8 },
  tlMonthText: { fontSize: 17, fontWeight: '900' },
  tlMonthRec: { fontSize: 13, fontWeight: '700' },
  tl: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 8, minHeight: 88 },
  tlStub: { width: 56, alignItems: 'center', justifyContent: 'center' },
  tlDay: { fontSize: 22, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tlWeekday: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  tlPerf: { width: 1, overflow: 'hidden', marginVertical: 10 },
  tlPerfLine: { width: 3, flex: 1, borderWidth: 1, borderStyle: 'dashed', borderRadius: 1 },
  tlMain: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, gap: 4, justifyContent: 'center' },
  tlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tlTitle: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  tlPill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  tlPillText: { fontSize: 12, fontWeight: '900' },
  tlScore: { fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  tlMeta: { fontSize: 12, fontWeight: '600' },
  tlThumb: { width: 72, alignSelf: 'stretch' },
  photoCardImage: { height: 180, alignItems: 'center', justifyContent: 'center' },
  photoCardImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  photoCardEmpty: { alignItems: 'center', gap: 6 },
  photoCardEmptyText: { fontSize: 12, fontWeight: '700' },
  photoCardBadge: { position: 'absolute', top: 12, left: 12, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  photoCardBadgeText: { fontSize: 12, fontWeight: '900' },
  photoCardCount: { position: 'absolute', top: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: 'rgba(0,0,0,0.55)' },
  photoCardCountText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  photoCardBody: { paddingHorizontal: 16, paddingVertical: 14, gap: 6 },
  photoCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  photoCardTitle: { flex: 1, fontSize: 15, fontWeight: '800' },
  photoCardScore: { fontSize: 18, fontWeight: '900' },
  photoCardMeta: { flex: 1, fontSize: 12, fontWeight: '600' },
  photoCardStars: { fontSize: 13, color: Accent.orange, letterSpacing: 1 },
};

const baseStyles = {
  filterBar: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1.5,
  },
  iconOnlyBtn: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortTextBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teamFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
  },
  teamFilterChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  writeBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  writeBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  diaryCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    borderBottomWidth: 1,
    paddingBottom: 6,
  },
  ratingStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  starText: {
    color: '#FBC02D',
    fontSize: 13,
    fontWeight: 'bold',
  },
  outcomeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  outcomeBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
  },
  scoreboardArea: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  teamCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  teamNameText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  scoreCol: {
    marginHorizontal: 12,
  },
  scoreText: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  metaText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  photoContainer: {
    marginTop: 12,
    borderRadius: 8,
    overflow: 'hidden',
    height: 120,
  },
  photoThumbnail: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    ...webContentWidth,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    paddingBottom: 35,
  },
  modalHeaderDrag: {
    width: 40,
    height: 4,
    backgroundColor: '#C6C8CA',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    alignSelf: 'center',
    marginBottom: 15,
  },
  filterSection: {
    marginBottom: 20,
  },
  filterLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipBtnWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  teamHorizontalScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  modalCloseBtn: {
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  modalCloseBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  detailOverlay: {
    flex: 1,
  },
  detailHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1.5,
  },
  detailHeaderBtn: {
    padding: 8,
  },
  detailHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  menuDropdown: {
    position: 'absolute',
    top: 56,
    right: 16,
    width: 110,
    borderRadius: 8,
    borderWidth: 1.5,
    zIndex: 1000,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  menuItemText: {
    fontSize: 13,
    fontWeight: '800',
  },
  detailScrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  detailPhotoCard: {
    borderWidth: 1.5,
    borderRadius: 16,
    overflow: 'hidden',
    height: 180,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  detailCardImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoNavBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoNavBtnLeft: {
    left: 8,
  },
  photoNavBtnRight: {
    right: 8,
  },
  photoDotsRow: {
    position: 'absolute',
    bottom: 10,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  photoDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  photoDotActive: {
    backgroundColor: '#ffffff',
    width: 14,
  },
  detailCard: {
    borderWidth: 1.5,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  detailSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailSummaryMetaText: {
    fontSize: 11,
    fontWeight: '800',
  },
  detailOutcomeBadge: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  detailOutcomeBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
  },
  detailScoreboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  detailTeamCol: {
    alignItems: 'center',
    flex: 1.5,
  },
  detailTeamName: {
    fontSize: 12.5,
    fontWeight: '900',
    marginTop: 6,
    textAlign: 'center',
  },
  detailScoreText: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 2,
    flex: 1,
    textAlign: 'center',
  },
  detailCardLabel: {
    fontSize: 12.5,
    fontWeight: '900',
    marginBottom: 10,
  },
  detailGoodsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    borderRadius: 20,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  detailGoodsChipImage: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  detailGoodsChipPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailStarsRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  detailSpendingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailSpendingTotalText: {
    fontSize: 14,
    fontWeight: '900',
  },
  detailSpendingDivider: {
    height: 1,
    marginVertical: 12,
  },
  detailSpendingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 6,
  },
  detailSpendingRowLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  detailSpendingRowAmount: {
    fontSize: 12,
    fontWeight: '900',
  },
  detailThoughtsText: {
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 18,
    marginTop: 4,
  },
  ratingTextLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  listTeamLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1.5,
  },
  listTeamRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    flex: 1.5,
  },
  listTeamName: {
    fontSize: 12.5,
    fontWeight: '900',
    flex: 1,
  },
  listScoreBox: {
    backgroundColor: '#001C48',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    minWidth: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  listScoreText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  dashedDivider: {
    borderBottomWidth: 1.2,
    borderStyle: 'dashed',
    marginVertical: 10,
    width: '100%',
  },
  simplifiedCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  simLeftCol: {
    width: 90,
    justifyContent: 'center',
  },
  simDateText: {
    fontSize: 12.5,
    fontWeight: '900',
  },
  simStadiumText: {
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 2,
  },
  simVerticalLine: {
    width: 1.5,
    height: 36,
    marginHorizontal: 12,
  },
  simCenterCol: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  simRightCol: {
    width: 70,
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
  },
  simTeamText: {
    fontSize: 12,
    fontWeight: '800',
    maxWidth: 45,
  },
  simScoreText: {
    fontSize: 12,
    fontWeight: '900',
  },
  simOutcomeBadge: {
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  simOutcomeBadgeText: {
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '900',
  },
  simStarsText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FBC02D',
  },
  feedCard: {
    borderWidth: 1.5,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  feedPhotoContainer: {
    width: '100%',
    aspectRatio: 1,
    position: 'relative',
  },
  feedImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  feedPhotoPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  feedPlaceholderText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '800',
  },
  feedPhotoNavBtn: {
    position: 'absolute',
    top: '50%',
    marginTop: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedPhotoNavBtnLeft: {
    left: 8,
  },
  feedPhotoNavBtnRight: {
    right: 8,
  },
  feedPhotoDotsRow: {
    position: 'absolute',
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
  },
  feedPhotoDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  feedPhotoDotActive: {
    backgroundColor: '#ffffff',
    width: 14,
  },
  feedBodyContainer: {
    padding: 16,
  },
  feedOutcomeBadge: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  feedOutcomeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
  },
  feedMatchupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 6,
    marginVertical: 4,
  },
  feedMatchupText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  feedMetaText: {
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 2,
  },
  feedThoughtsBox: {
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  feedThoughtsText: {
    fontSize: 11.5,
    fontWeight: '600',
    lineHeight: 16,
  },
  leagueSubTab: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leagueSubTabText: {
    fontSize: 12,
    fontWeight: '900',
  },
  teamFilterChipAll: {
    width: '100%',
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  teamFilterChipTextAll: {
    fontSize: 11.5,
    fontWeight: '900',
  },
  teamFilterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-start',
  },
  teamFilterGridCell: {
    width: '32%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 4,
  },
  teamFilterGridCellText: {
    fontSize: 10.5,
    fontWeight: '800',
    flex: 1,
  },
  filterResetBtn: {
    flex: 3,
    height: 44,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterResetBtnText: {
    fontSize: 13,
    fontWeight: '900',
  },
  filterApplyBtn: {
    flex: 7,
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterApplyBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  fabBtn: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 999,
  },
};

const styles = StyleSheet.create(restyle(baseStyles, redesign));
