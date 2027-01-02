import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  Image,
  Animated,
  TouchableWithoutFeedback,
} from 'react-native';
import Modal from '../components/ui/AppModal';
import BottomInset from '../components/BottomInset';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import TeamBadge from '../components/TeamBadge';
import { regionName, seasonOf, seasonsIn, stadiumName, teamsOf } from '../constants/TeamData';
import SeasonChips from '../components/ui/SeasonChips';
import { calculateOutcome } from '../utils/achievements';
import { storage } from '../utils/storage';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import { showAlert } from '../utils/appAlert';
import Ionicons from '@expo/vector-icons/Ionicons';
import StaggerItem, { useStaggerClock } from '../components/ui/Stagger';
import PressableScale from '../components/ui/PressableScale';
import LogDetailModal from '../components/LogDetailModal';
import { photosOf } from '../utils/photoRefs';
import useRubberBand from '../hooks/useRubberBand';
import usePhotoTransition from '../hooks/usePhotoTransition';
import { Accent, OutcomeColors } from '../constants/theme';
import CoachMarks from '../components/CoachMarks';
import { sampleLog } from '../utils/coachMarks';
import { getTodayString } from '../utils/date';
import { BUNDLED_SCHEDULE } from '../utils/schedule';
import PopupMenu from '../components/ui/PopupMenu';
import KebabMenu from '../components/ui/KebabMenu';

const OUTCOME_OPTIONS = [
  { key: 'all', label: '전체' },
  { key: '승', label: '승리' },
  { key: '무', label: '무승부' },
  { key: '패', label: '패배' },
  { key: '관전', label: '관전' },
];

const SAMPLE_PHOTO = require('../assets/tutorial/sample-stadium.jpg');

// Which corners of the list photo its card rounds, per view mode.
const PHOTO_CORNERS = {
  ticket: { borderTopRightRadius: 16, borderBottomRightRadius: 16 },
  large: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
};

// The write form's step with the photos.
const PHOTO_STEP = 2;

const VIEW_MODE_KEY = 'kleague_diarylist_viewmode_v2';

export default function DiaryListScreen({
  theme = 'light',
  logs = [],
  expenses = [],
  myTeam,
  nickname,
  avatarUrl,
  goods = [],
  goodsLogLinks = [],
  isAdFree = false,
  onDeleteLog,
  onOpenWriteForm,
  onOpenPastGames,
  writeAutofill,
  setWriteAutofill,
  focusedLogId,
  clearFocusedLogId,
  onEditLog,
  guideLogIds = null,
  onGuideEnd,
  holdGuide = false,
}) {
  const [selectedLog, setSelectedLog] = useState(null);
  const registerItems = [
    { icon: 'checkmark-done-outline', label: '일괄 등록하기', onPress: onOpenPastGames },
    { icon: 'create-outline', label: '개별 등록하기', onPress: onOpenWriteForm },
  ];
  const coach = { filter: useRef(null), first: useRef(null), photo: useRef(null), edit: useRef(null) };
  // After games were registered at once: how to add the rest. It starts in the
  // list and ends in the opened diary.
  const [guideInDetail, setGuideInDetail] = useState(false);
  // No entries yet: the guide shows one pretend entry so there is a card to point at.
  const [coachSample, setCoachSample] = useState(null);
  const [filterVisible, setFilterVisible] = useState(false);
  const transition = usePhotoTransition({ onClosed: () => setSelectedLog(null) });
  const band = useRubberBand();
  const openDetail = (log, uri) => transition.open({ id: log.id, uri, radii: PHOTO_CORNERS[viewMode] }, () => setSelectedLog(log));
  // Only the first photo is in the list, so only that one can fly back to it.
  const closeDetail = () => transition.close(selectedLog
    ? { id: selectedLog.id, uri: photosOf(selectedLog)[0], radii: PHOTO_CORNERS[viewMode] }
    : null);

  // Restore the last-chosen view mode so it survives switching tabs and back,
  // instead of always resetting to '기본모드' on remount.
  useEffect(() => {
    storage.getItem(VIEW_MODE_KEY, 'ticket').then((saved) => {
      if (saved && saved !== 'feed') setViewMode(saved);
    });
  }, []);

  const { translateY: filterTranslateY, panResponder: filterPanResponder } =
    useSwipeDismissModal(() => setFilterVisible(false));
  
  // Filter States
  const [filterTeam, setFilterTeam] = useState('all');
  const [filterOutcome, setFilterOutcome] = useState('all'); // all, 승, 무, 패, 관전
  const [sortOrder, setSortOrder] = useState('newest'); // newest, oldest
  const [seasonPick, setSeason] = useState('all'); // 'all' or a year
  const seasons = React.useMemo(() => seasonsIn(logs), [logs]);
  // Deleting a season's last diary falls back to every season.
  const season = seasons.includes(seasonPick) ? seasonPick : 'all';
  const [savedViewMode, setViewMode] = useState('ticket'); // ticket, large, simplified
  // The simple view has no photo button to point at.
  const viewMode = guideLogIds && savedViewMode === 'simplified' ? 'ticket' : savedViewMode;
  // A new filter, order or view plays the entrance again.
  const entrance = useStaggerClock([viewMode, sortOrder, season, filterTeam, filterOutcome].join('|'));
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
        openDetail(matchedLog, null);
      }
      if (clearFocusedLogId) {
        clearFocusedLogId();
      }
    }
  }, [focusedLogId, logs]);

  const activeColors = Colors[theme];

  // Filter & Sort Logic
  const getFilteredLogs = () => {
    let result = season === 'all' ? [...logs] : logs.filter((log) => seasonOf(log.date) === season);

    // The guide shows only the new diaries, so the first card is one of them.
    if (guideLogIds) result = result.filter((log) => guideLogIds.includes(log.id));

    // 1. Team Filter
    if (filterTeam !== 'all') {
      result = result.filter(
        (log) => log.homeTeam === filterTeam || log.awayTeam === filterTeam
      );
    }

    // 2. Outcome Filter
    if (filterOutcome !== 'all') {
      result = result.filter((log) => calculateOutcome(log, myTeam) === filterOutcome);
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
  const filterLabels = [
    filterOutcome !== 'all' && OUTCOME_OPTIONS.find((o) => o.key === filterOutcome)?.label,
    filterTeam !== 'all' && regionName(filterTeam),
  ].filter(Boolean);
  const isFiltered = filterLabels.length > 0;
  const clearFilter = () => {
    setFilterOutcome('all');
    setFilterTeam('all');
    setFilterLeagueTab('K1');
  };
  const listData = coachSample && filteredLogs.length === 0 ? [coachSample] : filteredLogs;
  const monthRecords = React.useMemo(() => {
    const map = {};
    filteredLogs.forEach((l) => {
      const key = (l.date || '').slice(0, 7);
      if (!map[key]) map[key] = { w: 0, d: 0, l: 0, v: 0 };
      const o = calculateOutcome(l, myTeam);
      if (o === '승') map[key].w++; else if (o === '패') map[key].l++; else if (o === '무') map[key].d++; else map[key].v++;
    });
    return map;
  }, [filteredLogs, myTeam]);

  const isDark = theme === 'dark';
  const activeColor = isDark ? activeColors.brandRed : activeColors.brandNavy;
  const addColors = isDark ? { bg: '#1B2A45', ink: '#84ADFF' } : { bg: '#E6EEFB', ink: '#2E5AAC' };
  const activeTintBg = isDark ? 'rgba(238, 50, 36, 0.15)' : 'rgba(0, 28, 72, 0.06)';
  const activeTextColor = isDark ? '#ffffff' : activeColors.brandNavy;

  const handleCardClick = (log) => openDetail(log, viewMode === 'simplified' ? null : photosOf(log)[0]);

  const editSelected = () => { transition.close(null); onEditLog?.(selectedLog); };

  // The diary stays open, ready to be edited.
  const endGuide = () => {
    setTimeout(() => {
      setGuideInDetail(false);
      onGuideEnd();
    }, 400);
  };

  const handleDelete = (logId) => {
    onDeleteLog(logId);
    transition.close(null);
  };

  const handleDeleteConfirm = (logId) => {
    showAlert(
      '일지 삭제',
      '이 직관일지를 삭제할까요?',
      [
        { text: '취소', style: 'cancel' },
        { text: '삭제', style: 'destructive', onPress: () => handleDelete(logId) }
      ]
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      {/* List Header Filter bar */}
      <View style={[styles.filterBar, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
        <View style={styles.filterLeft}>
        <TouchableOpacity ref={coach.filter} accessibilityRole="button" hitSlop={6} accessibilityLabel={isFiltered ? `필터 켜짐, ${filterLabels.join(', ')}` : '필터'}
          style={styles.iconOnlyBtn}
          onPress={openFilterModal}
          activeOpacity={0.7}
        >
          <Ionicons name={isFiltered ? 'filter' : 'filter-outline'} size={20} color={isFiltered ? activeColor : activeColors.textBody} />
        </TouchableOpacity>
        {isFiltered && (
          <TouchableOpacity
            onPress={clearFilter}
            hitSlop={8}
            style={[styles.filterOn, { borderColor: activeColor, backgroundColor: activeTintBg }]}
            accessibilityRole="button"
            accessibilityLabel={`${filterLabels.join(', ')} 필터 끄기`}
          >
            <Text style={[styles.filterOnText, { color: activeTextColor }]} numberOfLines={1}>{filterLabels.join(' · ')}</Text>
            <Ionicons name="close" size={14} color={activeTextColor} />
          </TouchableOpacity>
        )}
        </View>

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

      {seasons.length > 1 && (
        <SeasonChips theme={theme} seasons={seasons} value={season} onChange={setSeason} style={styles.seasonRow} />
      )}

      {/* Virtualized: a season of diaries should not all be laid out at once. */}
      <View style={styles.listClip}>
      <Animated.View style={[styles.listBand, band.style]} {...band.panHandlers}>
      <FlatList
        ref={band.listRef}
        {...band.listProps}
        data={listData}
        keyExtractor={(log) => log.id}
        contentContainerStyle={styles.scrollContainer}
        initialNumToRender={5}
        windowSize={7}
        ListEmptyComponent={(
          <View style={styles.emptyContainer}>
            <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
              {isFiltered ? '조건에 맞는 일지가 없어요' : '아직 일지가 없어요'}
            </Text>
            {isFiltered ? (
              <TouchableOpacity style={[styles.writeBtn, { backgroundColor: activeColors.brandNavy }]} onPress={clearFilter} accessibilityRole="button">
                <Text style={styles.writeBtnText}>필터 초기화</Text>
              </TouchableOpacity>
            ) : (
              <PopupMenu theme={theme} items={registerItems} style={[styles.writeBtn, { backgroundColor: activeColors.brandNavy }]}>
                <Text style={styles.writeBtnText}>일지 쓰기</Text>
              </PopupMenu>
            )}
          </View>
        )}
        renderItem={({ item: log, index: logIndex }) => <View ref={logIndex === 0 ? coach.first : undefined} collapsable={false}><StaggerItem clock={entrance} index={logIndex}>{(() => {
            const outcome = calculateOutcome(log, myTeam);
            const place = stadiumName(log.stadium);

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
                    <Text style={[styles.simDateText, { color: isDark ? '#FFFFFF' : activeColors.brandNavy }]}>{cleanDate}</Text>
                    {!!place && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2 }}>
                      <Ionicons name="location" size={10} color={activeColors.brandRed} />
                      <Text style={[styles.simStadiumText, { color: activeColors.textMuted }]} numberOfLines={1}>
                        {place.replace('월드컵경기장', ' W').replace('축구경기장', ' 축구장')}
                      </Text>
                    </View>}
                  </View>

                  {/* Vertical Line */}
                  <View style={[styles.simVerticalLine, { backgroundColor: activeColors.borderColor }]} />

                  {/* Center part: Teams & logos matchup */}
                  <View style={styles.simCenterCol}>
                    <Text style={[styles.simTeamText, { color: activeColors.textBody, textAlign: 'right' }]} numberOfLines={1}>
                      {regionName(log.homeTeam)}
                    </Text>
                    <TeamBadge teamName={log.homeTeam} size={15} />
                    <Text style={{ fontSize: 9, fontWeight: '800', color: activeColors.textMuted }}>VS</Text>
                    <TeamBadge teamName={log.awayTeam} size={15} />
                    <Text style={[styles.simTeamText, { color: activeColors.textBody }]} numberOfLines={1}>
                      {regionName(log.awayTeam)}
                    </Text>
                  </View>

                  {/* Right part: Score and Rating stars */}
                  <View style={styles.simRightCol}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={[styles.simScoreText, { color: activeTextColor }]}>
                        {log.homeScore}:{log.awayScore}
                      </Text>
                      <View style={[
                        styles.simOutcomeBadge,
                        { backgroundColor: OutcomeColors[outcome] || OutcomeColors.무 }
                      ]}>
                        <Text style={styles.simOutcomeBadgeText}>{outcome}</Text>
                      </View>
                    </View>
                    {log.rating ? <Text style={[styles.simStarsText, { color: activeTextColor }]}>⭐ {log.rating}</Text> : null}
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
              const rec = monthRecords[month] || { w: 0, d: 0, l: 0, v: 0 };
              const recText = [rec.w && `${rec.w}승`, rec.d && `${rec.d}무`, rec.l && `${rec.l}패`, rec.v && `${rec.v}관전`].filter(Boolean).join(' ');
              const thisYear = String(new Date().getFullYear());
              const monthLabel = month.slice(0, 4) === thisYear ? `${Number(month.slice(5))}월` : `${month.slice(0, 4)}년 ${Number(month.slice(5))}월`;
              const d = new Date(log.date);
              const weekday = Number.isNaN(d.getTime()) ? '' : ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
              // Home first in both, so the score reads the same in every view.
              const title = `${regionName(log.homeTeam)} vs ${regionName(log.awayTeam)}`;
              const score = `${log.homeScore} : ${log.awayScore}`;
              const pill = outcome === '승'
                ? { t: '승', bg: ink, fg: isDark ? '#0E1116' : '#FFFFFF' }
                : outcome === '패'
                  ? { t: '패', bg: isDark ? 'rgba(240, 68, 56, 0.18)' : '#FEF3F2', fg: isDark ? '#FDA29B' : '#B42318' }
                  : { t: outcome, bg: activeColors.bgTag, fg: activeColors.textBody };
              const thumb = photosOf(log)[0];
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
                      {place ? <Text style={[styles.tlMeta, { color: activeColors.textMuted }]} numberOfLines={1}>{place}</Text> : null}
                    </View>
                    {thumb && <Animated.Image resizeMethod="resize" {...transition.thumbProps(log.id)} source={{ uri: thumb }} style={[styles.tlThumb, { opacity: transition.thumbOpacity(log.id) }]} />}
                    {!thumb && (
                      <TouchableOpacity ref={logIndex === 0 ? coach.photo : undefined} onPress={() => onEditLog?.(log, PHOTO_STEP)} style={[styles.tlAdd, { backgroundColor: addColors.bg, borderColor: addColors.ink }]} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel="사진 등록하기">
                        <Ionicons name="camera" size={22} color={addColors.ink} />
                        <Text style={[styles.tlAddText, { color: addColors.ink }]}>사진{'\n'}등록하기</Text>
                      </TouchableOpacity>
                    )}
                  </PressableScale>
                </View>
              );
            }

            // 'large' view: the DiaryCard photo card component.
            const cardPhotos = photosOf(log);
            const badge = outcome === '승'
              ? { bg: '#0B1F45', ink: '#FFFFFF', text: '승리' }
              : outcome === '패' ? { bg: '#B42318', ink: '#FFFFFF', text: '패배' } : { bg: '#FFFFFF', ink: '#0B1F45', text: outcome === '무' ? '무승부' : outcome };
            return (
              <PressableScale
                onPress={() => handleCardClick(log)}
                scaleTo={0.97}
                style={[styles.photoCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                accessibilityLabel={`${log.homeTeam} 대 ${log.awayTeam} ${log.homeScore} 대 ${log.awayScore}, ${badge.text}, ${log.date}`}
              >
                <View style={[styles.photoCardImage, { backgroundColor: activeColors.bgTag }]}>
                  {cardPhotos[0] ? (
                    <Animated.Image resizeMethod="resize" {...transition.thumbProps(log.id)} source={{ uri: cardPhotos[0] }} style={[styles.photoCardImg, { opacity: transition.thumbOpacity(log.id) }]} />
                  ) : (
                    <TouchableOpacity onPress={() => onEditLog?.(log, PHOTO_STEP)} style={styles.photoCardEmpty} activeOpacity={0.6} accessibilityRole="button">
                      <View ref={logIndex === 0 ? coach.photo : undefined} collapsable={false} style={[styles.photoCardAdd, { backgroundColor: addColors.bg, borderColor: addColors.ink }]}>
                        <Ionicons name="camera" size={20} color={addColors.ink} />
                        <Text style={[styles.photoCardAddText, { color: addColors.ink }]}>사진 등록하기</Text>
                      </View>
                    </TouchableOpacity>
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
                    <Text style={[styles.photoCardMeta, { color: activeColors.textMuted }]} numberOfLines={1}>{[log.date.replace(/-/g, '.'), place].filter(Boolean).join(' · ')}</Text>
                    <Text style={styles.photoCardStars} accessibilityLabel={log.rating ? `평점 ${log.rating}점` : '평점 없음'}>
                      {'★'.repeat(log.rating || 0)}<Text style={{ color: activeColors.borderColor }}>{'★'.repeat(5 - (log.rating || 0))}</Text>
                    </Text>
                  </View>
                </View>
              </PressableScale>
            );
          })()}</StaggerItem></View>}
      />
      </Animated.View>
      </View>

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
            <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>필터</Text>

            {/* 1. View Mode Settings */}
            <View style={styles.filterSection}>
              <Text style={[styles.filterLabel, { color: activeColors.textBody }]}>보기</Text>
              <View style={styles.chipsRow}>
                {[
                  { key: 'ticket', label: '티켓', icon: 'ticket-outline' },
                  { key: 'large', label: '사진 크게', icon: 'albums-outline' },
                  { key: 'simplified', label: '간단모드', icon: 'list-outline' }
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
              <Text style={[styles.filterLabel, { color: activeColors.textBody }]}>경기 결과</Text>
              <View style={styles.chipsRow}>
                {OUTCOME_OPTIONS.map((outOpt) => {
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
              <Text style={[styles.filterLabel, { color: activeColors.textBody, marginBottom: 10 }]}>구단</Text>
              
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
                    K리그1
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
                    K리그2
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 3-Column Team Grid */}
              <View style={styles.teamFilterGrid}>
                {['전체', ...teamsOf(season === 'all' ? null : season)[tempFilterLeagueTab]].map((teamName) => {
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
                  setTempViewMode('ticket');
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
                  적용
                </Text>
              </TouchableOpacity>
            </View>
            <BottomInset />
          </Animated.View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>

      {/* 2. Diary Detail View modal sheet */}
      <LogDetailModal
        theme={theme}
        log={selectedLog}
        author={{ nickname, avatarUrl }}
        team={myTeam}
        goods={goods}
        goodsLogLinks={goodsLogLinks}
        expenses={expenses}
        transition={transition}
        onBack={closeDetail}
        onEdit={editSelected}
        menu={(
          <View ref={coach.edit} collapsable={false}>
            <KebabMenu
              theme={theme}
              color="#FFFFFF"
              items={[
                { icon: 'create-outline', label: '수정', onPress: editSelected },
                { icon: 'trash-outline', label: '삭제', danger: true, onPress: () => handleDeleteConfirm(selectedLog.id) },
              ]}
            />
            {guideInDetail && (
              <CoachMarks
                theme={theme}
                before={2}
                onFinish={endGuide}
                steps={[{ target: coach.edit, title: '수정에서 모두 입력해요', body: '이 버튼을 누르고 수정을 고르면 별점, 사진, 소감, 날씨, 함께 간 사람까지 넣을 수 있어요.' }]}
              />
            )}
          </View>
        )}
      />
      {/* Floating Action Button for writing new log */}
      <PopupMenu
        theme={theme}
        items={registerItems}
        above
        accessibilityLabel="일지 쓰기"
        style={[styles.fabBtn, { backgroundColor: isDark ? activeColors.brandRed : activeColors.brandNavy }]}
      >
        <Ionicons name="add" size={32} color="#ffffff" />
      </PopupMenu>
      {guideLogIds && !guideInDetail && (
        <CoachMarks
          theme={theme}
          after={1}
          delay={1500} // the list has just opened, and its cards are still sliding in
          onFinish={(skipped) => {
            if (skipped || !filteredLogs[0]) { onGuideEnd(); return; }
            setGuideInDetail(true);
            // The guide's own window has to go before the diary opens.
            setTimeout(() => openDetail(filteredLogs[0], null), 300);
          }}
          steps={[
            { target: coach.photo, title: '사진은 여기서 바로 넣어요', body: '사진 등록하기를 누르면 그날 찍은 사진과 별점을 넣을 수 있어요.' },
            { target: coach.first, title: '다른 내용은 일지를 눌러요', body: '등록한 일지를 누르면 자세한 화면이 열려요.' },
          ]}
        />
      )}
      <CoachMarks
        id="record"
        theme={theme}
        active={!selectedLog && !holdGuide}
        onFinish={() => setCoachSample(null)}
        steps={[
          { target: coach.filter, title: '보기 모드를 바꿀 수 있어요', body: '왼쪽 위 필터 버튼에서 티켓·사진 크게·간단모드로 바꾸고, 팀이나 결과로 골라 볼 수 있어요.' },
          {
            target: coach.first,
            before: () => {
              if (filteredLogs.length > 0) return false;
              setCoachSample(sampleLog(BUNDLED_SCHEDULE.games, myTeam, Image.resolveAssetSource(SAMPLE_PHOTO)?.uri, getTodayString()));
              return true;
            },
            title: '일지를 눌러 자세히 봐요', body: '일지를 누르면 사진, 소감, 그날의 기록을 한 화면에서 볼 수 있어요.' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  listClip: { flex: 1, overflow: 'hidden' },
  listBand: { flex: 1 },
  seasonRow: { marginTop: 12, marginHorizontal: 16 },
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
  filterLeft: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  filterOn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingLeft: 10, paddingRight: 8, borderRadius: 999, borderWidth: 1, flexShrink: 1 },
  filterOnText: { fontSize: 11.5, fontWeight: '800', flexShrink: 1 },
  sortTextBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 96,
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
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  writeBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    ...webContentWidth,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 35,
  },
  modalHeaderDrag: {
    width: 36,
    height: 4,
    backgroundColor: '#D0D5DD',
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
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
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
  simplifiedCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0,
    shadowRadius: 4,
    elevation: 0,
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
    borderRadius: 6,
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
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  filterResetBtnText: {
    fontSize: 13,
    fontWeight: '900',
  },
  filterApplyBtn: {
    flex: 7,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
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
  photoCard: { borderWidth: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 12 },
  tlMonth: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: 12,
    paddingBottom: 8,
  },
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
  tlAdd: { width: 78, margin: 10, marginLeft: 0, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tlAddText: { fontSize: 12.5, lineHeight: 17, fontWeight: '800', textAlign: 'center' },
  tlThumb: { width: 72, alignSelf: 'stretch' },
  photoCardImage: { height: 180, alignItems: 'center', justifyContent: 'center' },
  photoCardImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  photoCardEmpty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  photoCardAdd: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 20, borderRadius: 14, borderWidth: 1.5 },
  photoCardAddText: { fontSize: 15, fontWeight: '800' },
  photoCardBadge: { position: 'absolute', top: 12, left: 12, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4 },
  photoCardBadgeText: { fontSize: 12, fontWeight: '900' },
  photoCardCount: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  photoCardCountText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  photoCardBody: { paddingHorizontal: 16, paddingVertical: 14, gap: 6 },
  photoCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  photoCardTitle: { flex: 1, fontSize: 15, fontWeight: '800' },
  photoCardScore: { fontSize: 18, fontWeight: '900' },
  photoCardMeta: { flex: 1, fontSize: 12, fontWeight: '600' },
  photoCardStars: { fontSize: 13, color: Accent.orange, letterSpacing: 1 },
});

