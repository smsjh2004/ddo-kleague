import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Modal,
  Dimensions,
  Animated,
  PanResponder,
  TouchableWithoutFeedback,
} from 'react-native';
import BottomInset from '../components/BottomInset';
import MOCK_SCHEDULE from '../constants/schedule.json';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import TeamBadge from '../components/TeamBadge';
import { getTodayString, buildMonthGrid } from '../utils/date';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import { Ionicons } from '@expo/vector-icons';
import FadeInUp from '../components/ui/FadeInUp';
import CoachMarks from '../components/CoachMarks';
import { busyMonth } from '../utils/coachMarks';
import { Radius, statusColors } from '../constants/theme';
import { restyle } from '../utils/restyle';
import { storage } from '../utils/storage';
import { offScheduleHomeTeams, recentUnloggedMatches, toAutofill } from '../utils/recentMatches';

const NUDGE_DISMISSED_KEY = 'kleague_nudge_dismissed';

const { height } = Dimensions.get('window');

const DIVISION_OPTIONS = [
  { key: 'all', label: '전체' },
  { key: 'K1', label: 'K리그 1' },
  { key: 'K2', label: 'K리그 2' },
  { key: '코리아컵', label: '코리아컵' },
];

// The calendar unmounts when another tab opens. Its month, picked day and filters
// are kept here so coming back shows the same view (until the app restarts).
let savedView = null;

export default function CalendarScreen({
  theme = 'light',
  logs = [],
  myTeam,
  schedule = [],
  isAdFree = false,
  onWriteDiary,
  onViewDiaryDetail,
}) {
  const matchesSource = schedule && schedule.length > 0 ? schedule : MOCK_SCHEDULE;
  const todayStr = getTodayString();
  const [currentDate, setCurrentDate] = useState(() => savedView?.currentDate || new Date()); // Root baseline date
  const [selectedDay, setSelectedDay] = useState(() => (savedView ? savedView.selectedDay : null));
  const [sheetVisible, setSheetVisible] = useState(false);
  const [activeMatch, setActiveMatch] = useState(null);
  // No myTeam yet -> default to showing everyone's schedule instead of an empty "my team" view
  const [viewMode, setViewMode] = useState(() => savedView?.viewMode || (myTeam && myTeam.trim() !== '' ? 'myteam' : 'all'));
  const [divisionFilter, setDivisionFilter] = useState(() => savedView?.divisionFilter || 'all'); // 'all' | 'K1' | 'K2' | '코리아컵'
  const [teamFilter, setTeamFilter] = useState(() => savedView?.teamFilter || ''); // '' = every team
  useEffect(() => {
    savedView = { currentDate, selectedDay, viewMode, divisionFilter, teamFilter };
  }, [currentDate, selectedDay, viewMode, divisionFilter, teamFilter]);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const coach = { scroll: useRef(null), calendar: useRef(null), list: useRef(null), scope: useRef(null), restore: useRef(null) };

  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const cleanMyTeam = (myTeam || '').trim();

  // Right after a game, ask whether the fan went: the moment a diary is most
  // likely to be written. Dismissed games stay dismissed.
  const [dismissed, setDismissed] = useState(null);
  useEffect(() => {
    storage.getItem(NUDGE_DISMISSED_KEY, []).then((ids) => setDismissed(Array.isArray(ids) ? ids : []));
  }, []);
  const nudge = useMemo(() => {
    if (!dismissed) return null;
    return recentUnloggedMatches(matchesSource, logs, cleanMyTeam, todayStr, { days: 3, limit: 5 })
      .find((m) => !dismissed.includes(m.id)) || null;
  }, [dismissed, matchesSource, logs, cleanMyTeam, todayStr]);
  const dismissNudge = () => {
    const next = [...(dismissed || []), nudge.id].slice(-50);
    setDismissed(next);
    storage.setItem(NUDGE_DISMISSED_KEY, next);
  };
  // Light theme brand accent is navy, dark theme's is red - same swap used for the bottom tab bar in App.js
  const segmentActiveColor = isDark ? activeColors.brandRed : activeColors.brandNavy;
  const inkColor = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const primaryBg = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const primaryInk = isDark ? '#0E1116' : '#FFFFFF';
  const status = statusColors(isDark);
  const divisionLabel = DIVISION_OPTIONS.find((d) => d.key === divisionFilter)?.label;
  const filterActive = divisionFilter !== 'all' || !!teamFilter;
  const filterSummary = filterActive
    ? [divisionFilter !== 'all' && divisionLabel, teamFilter].filter(Boolean).join(' · ')
    : '모든 리그·팀';
  const goToday = () => {
    const now = new Date();
    setCurrentDate(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(now.getDate());
  };

  const { translateY: sheetTranslateY, panResponder: sheetPanResponder } =
    useSwipeDismissModal(() => setSheetVisible(false));
  const { translateY: filterTranslateY, panResponder: filterPanResponder } =
    useSwipeDismissModal(() => setFilterSheetVisible(false));

  const isMatchOfSelectedTeams = (match) => {
    return !!cleanMyTeam && (match.home.trim() === cleanMyTeam || match.away.trim() === cleanMyTeam);
  };

  const getDDay = (matchDate) => {
    const baseline = new Date(todayStr);
    const target = new Date(matchDate);
    const diff = Math.ceil((target - baseline) / (1000 * 60 * 60 * 24));
    if (diff === 0) return '오늘!';
    return diff > 0 ? `D-${diff}` : '종료';
  };

  // Get next match of myTeam (D-Day countdown)
  const getNextMyTeamMatch = () => {
    if (!myTeam) return null;
    const cleanTeam = myTeam.trim();
    const futureMatches = matchesSource.filter((m) => {
      return m.date >= todayStr && (m.home.trim() === cleanTeam || m.away.trim() === cleanTeam);
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
    return futureMatches[0] || null;
  };

  const nextMyTeamMatch = getNextMyTeamMatch();

  // Calendar cell math helpers
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-11
  const { firstDayIndex, lastDate, prevLastDate, monthStr } = buildMonthGrid(year, month);

  // Filter matches of this visible month: "내 팀 경기만" narrows to favorite
  // teams, "전체 일정 보기" shows everything (optionally narrowed by division
  // and/or a specific team, both picked from the filter bottom sheet)
  const monthMatches = useMemo(() => matchesSource.filter((match) => {
    if (!match.date.startsWith(monthStr)) return false;
    if (viewMode === 'myteam') return isMatchOfSelectedTeams(match);
    if (divisionFilter !== 'all' && match.league !== divisionFilter) return false;
    if (teamFilter && match.home.trim() !== teamFilter && match.away.trim() !== teamFilter) return false;
    return true;
  }), [matchesSource, monthStr, viewMode, divisionFilter, teamFilter, cleanMyTeam]);

  // Team names selectable in the filter sheet, scoped to the currently chosen
  // division (코리아컵 rosters differ entirely from K1/K2, so re-narrowing
  // avoids a huge combined list when a division is already picked)
  const filterableTeams = useMemo(() => {
    const scoped = divisionFilter === 'all'
      ? matchesSource
      : matchesSource.filter((m) => m.league === divisionFilter);
    const names = new Set();
    scoped.forEach((m) => { names.add(m.home.trim()); names.add(m.away.trim()); });
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'ko'));
  }, [matchesSource, divisionFilter]);

  // All of this month's matches grouped by date (unfiltered by viewMode/division)
  // for the day-cell grid, which needs every match on a day regardless of the
  // current view filter - avoids re-filtering the full ~520-entry schedule per
  // day cell on every render.
  const monthMatchesByDate = useMemo(() => {
    const map = new Map();
    for (const m of matchesSource) {
      if (!m.date.startsWith(monthStr)) continue;
      if (!map.has(m.date)) map.set(m.date, []);
      map.get(m.date).push(m);
    }
    return map;
  }, [matchesSource, monthStr]);

  const logDatesSet = useMemo(() => new Set(logs.map((l) => l.date)), [logs]);
  const offScheduleMarks = useMemo(() => offScheduleHomeTeams(matchesSource, logs), [matchesSource, logs]);

  // Filter visible list based on day click selection
  const dayFilteredMatches = selectedDay
    ? monthMatches.filter((m) => {
        const d = parseInt(m.date.split('-')[2]);
        return d === selectedDay;
      })
    : monthMatches;

  // Chronological order (date, then kickoff time) - schedule.json isn't
  // globally date-sorted across competitions (코리아컵 entries are appended
  // as their own block after K1/K2), so without this a day mixing 코리아컵
  // with K1/K2 matches rendered out of kickoff order. MyTeam's match on a
  // shared date/time is a same-slot tiebreak only, not a full bubble-to-top.
  const displayedMatches = useMemo(() => [...dayFilteredMatches].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.time !== b.time) return a.time < b.time ? -1 : 1;
    if (viewMode === 'all') {
      const aFav = isMatchOfSelectedTeams(a) ? 0 : 1;
      const bFav = isMatchOfSelectedTeams(b) ? 0 : 1;
      return aFav - bFav;
    }
    return 0;
  }), [dayFilteredMatches, viewMode, cleanMyTeam]);

  // Functional updates so these stay correct even when called from a
  // PanResponder ref created on an earlier render (swipe gesture below).
  const handlePrevMonth = () => {
    setSelectedDay(null);
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setSelectedDay(null);
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Swipe left/right on the calendar card to move between months
  const swipePanResponder = React.useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) =>
        Math.abs(gestureState.dx) > 20 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dx < -40) {
          handleNextMonth();
        } else if (gestureState.dx > 40) {
          handlePrevMonth();
        }
      },
    })
  ).current;

  // Jump the calendar to a match's month and focus that day (used by the D-Day widget)
  const focusOnMatch = (match) => {
    const [y, m, d] = match.date.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, 1));
    setSelectedDay(d);
  };

  const handleCellClick = (dayNum, isCurrentMonth) => {
    if (!isCurrentMonth) return;
    setSelectedDay(selectedDay === dayNum ? null : dayNum);
  };

  const handleCardClick = (match) => {
    const matchLog = logs.find((l) =>
      l.date === match.date &&
      ((l.homeTeam === match.home && l.awayTeam === match.away) ||
       (l.homeTeam === match.away && l.awayTeam === match.home))
    );

    if (matchLog) {
      if (onViewDiaryDetail) {
        onViewDiaryDetail(matchLog.id);
      }
    } else {
      setActiveMatch(match);
      setSheetVisible(true);
    }
  };

  // Render Grid Cells
  const renderCalendarCells = () => {
    const cells = [];

    // 1. Blank cells before the 1st
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(<View key={`pad-start-${i}`} style={styles.dayCellContainer} />);
    }

    // 2. Current month cells
    for (let i = 1; i <= lastDate; i++) {
      const cellDayStr = `${monthStr}-${i.toString().padStart(2, '0')}`;
      const dayMatches = monthMatchesByDate.get(cellDayStr) || [];
      const favMatch = dayMatches.find((m) => isMatchOfSelectedTeams(m));

      // "내 팀 경기만" mode: H/A badge for the favorite team's match that day
      let badgeType = ''; // 'H' or 'A'
      if (viewMode === 'myteam' && favMatch) {
        badgeType = favMatch.home.trim() === cleanMyTeam ? 'H' : 'A';
      }

      // "전체 일정 보기" mode: a dot for any match that day matching the
      // current division/team filter, a glowing red dot instead if it's a
      // favorite team's match OR (dayMatchesInDivision is already scoped to
      // teamFilter, so a non-empty match there guarantees it's that team's
      // match) the specific team currently picked in the filter sheet.
      const dayMatchesInDivision = dayMatches.filter((m) => {
        if (divisionFilter !== 'all' && m.league !== divisionFilter) return false;
        if (teamFilter && m.home.trim() !== teamFilter && m.away.trim() !== teamFilter) return false;
        return true;
      });
      const showAllModeDot = viewMode === 'all' && dayMatchesInDivision.length > 0;
      const showFavDot = showAllModeDot && (!!favMatch || !!teamFilter);

      const isToday = cellDayStr === todayStr;
      const isSelected = selectedDay === i;
      const dayHasLog = logDatesSet.has(cellDayStr);
      const offScheduleHome = offScheduleMarks.get(cellDayStr);

      // Priority when a day is more than one thing at once: tapped selection
      // always wins (clearest, most immediate state), then "today", then a
      // recorded diary log - so states never fight for the same border/fill.
      const weekdayIndex = (firstDayIndex + i - 1) % 7;
      const dayColor = weekdayIndex === 0 ? '#D92D20' : weekdayIndex === 6 ? (isDark ? '#7CA6F8' : '#2563EB') : activeColors.textBody;
      const opponent = favMatch ? (favMatch.home.trim() === cleanMyTeam ? favMatch.away : favMatch.home) : null;

      cells.push(
        <TouchableOpacity
          key={`curr-${i}`}
          style={[styles.dayCellContainer, isSelected && { backgroundColor: activeColors.bgTag }]}
          onPress={() => handleCellClick(i, true)}
          activeOpacity={0.7}
          accessibilityLabel={`${month + 1}월 ${i}일${favMatch ? `, ${opponent} ${badgeType === 'H' ? '홈' : '원정'} 경기` : ''}${offScheduleHome ? `, ${offScheduleHome} 홈 경기` : ''}${dayHasLog ? ', 직관 기록 있음' : ''}`}
          accessibilityState={{ selected: isSelected }}
        >
          <View style={[styles.dayCircle, dayHasLog && { backgroundColor: status.done.fg, borderRadius: 999 }, isToday && !dayHasLog && { backgroundColor: primaryBg, borderRadius: 999 }]}>
            <Text style={[styles.dayText, { color: dayHasLog ? (isDark ? '#053321' : '#FFFFFF') : isToday ? primaryInk : dayColor, fontWeight: isToday || favMatch || dayHasLog ? '900' : '600' }]}>{i}</Text>
          </View>
          {viewMode === 'myteam' && favMatch ? (
            <>
              <TeamBadge teamName={opponent} size={18} />
              <Text style={[styles.haText, { color: badgeType === 'H' ? inkColor : activeColors.textMuted }]}>{badgeType === 'H' ? '홈' : '원정'}</Text>
            </>
          ) : offScheduleHome ? (
            // A game the diary has but the schedule does not: show its home side.
            <TeamBadge teamName={offScheduleHome} size={18} />
          ) : showAllModeDot ? (
            <View style={[styles.dotIndicator, { backgroundColor: showFavDot ? activeColors.brandRed : activeColors.textMuted }]} />
          ) : null}
        </TouchableOpacity>
      );
    }

    // 3. Blank cells to finish the last week
    while (cells.length % 7 !== 0) {
      cells.push(<View key={`pad-end-${cells.length}`} style={styles.dayCellContainer} />);
    }

    return cells;
  };

  // Sheet info: my record against the opponent, from diary logs.
  const headToHead = useMemo(() => {
    if (!activeMatch || !cleanMyTeam) return null;
    const isHome = activeMatch.home.trim() === cleanMyTeam;
    if (!isHome && activeMatch.away.trim() !== cleanMyTeam) return null;
    const opponent = (isHome ? activeMatch.away : activeMatch.home).trim();
    const result = { opponent, wins: 0, draws: 0, losses: 0 };
    logs.forEach((l) => {
      const home = (l.homeTeam || '').trim();
      const away = (l.awayTeam || '').trim();
      const mineHome = home === cleanMyTeam && away === opponent;
      if (!mineHome && !(away === cleanMyTeam && home === opponent)) return;
      const mine = Number(mineHome ? l.homeScore : l.awayScore);
      const theirs = Number(mineHome ? l.awayScore : l.homeScore);
      if (Number.isNaN(mine) || Number.isNaN(theirs)) return;
      if (mine > theirs) result.wins++;
      else if (mine < theirs) result.losses++;
      else result.draws++;
    });
    return result;
  }, [activeMatch, cleanMyTeam, logs]);
  const sheetHasLog = !!activeMatch && logs.some((l) =>
    l.date === activeMatch.date &&
    ((l.homeTeam === activeMatch.home && l.awayTeam === activeMatch.away) ||
     (l.homeTeam === activeMatch.away && l.awayTeam === activeMatch.home))
  );

  // A match only counts as "over" once it's a past date, or today with a final
  // score already synced in - keeps same-day matches blocked until they finish.
  const hasMatchEnded = activeMatch && (
    activeMatch.date < todayStr ||
    (activeMatch.homeScore !== null && activeMatch.homeScore !== undefined &&
     activeMatch.awayScore !== null && activeMatch.awayScore !== undefined)
  );

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScrollView ref={coach.scroll} contentContainerStyle={styles.scrollContainer}>

        {nudge && (() => {
          const isHome = nudge.home === cleanMyTeam;
          const opponent = (isHome ? nudge.away : nudge.home).replace(/ FC.*$/, '');
          const [y, mo, d] = todayStr.split('-').map(Number);
          const yesterday = new Date(Date.UTC(y, mo - 1, d - 1)).toISOString().slice(0, 10);
          const when = nudge.date === todayStr ? '오늘' : nudge.date === yesterday ? '어제' : nudge.date.slice(5).replace('-', '.');
          return (
            <View style={[styles.nudge, { backgroundColor: isDark ? '#222833' : activeColors.brandNavy }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.nudgeMeta}>{when} · {isHome ? '홈' : '원정'}</Text>
                <Text style={styles.nudgeTitle} numberOfLines={1}>{opponent}전, 다녀오셨나요?</Text>
              </View>
              <TouchableOpacity
                style={styles.nudgeBtn}
                onPress={() => onWriteDiary({ matchId: nudge.id, ...toAutofill(nudge) })}
                accessibilityRole="button"
              >
                <Text style={[styles.nudgeBtnText, { color: isDark ? '#0E1116' : activeColors.brandNavy }]}>기록하기</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={dismissNudge} style={styles.nudgeClose} accessibilityRole="button" accessibilityLabel="알림 닫기">
                <Ionicons name="close" size={18} color="#C7D2E5" />
              </TouchableOpacity>
            </View>
          );
        })()}

        <View style={styles.monthHeader}>
          <View style={styles.monthTitleRow}>
            <Text style={[styles.monthBig, { color: inkColor }]}>{month + 1}월</Text>
            <Text style={[styles.yearSmall, { color: activeColors.textMuted }]}>{year}</Text>
          </View>
          <View style={styles.monthActions}>
            <TouchableOpacity hitSlop={6} onPress={goToday} style={[styles.todayBtn, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]} accessibilityLabel="오늘로 이동">
              <Text style={[styles.todayBtnText, { color: activeColors.textBody }]}>오늘</Text>
            </TouchableOpacity>
            <TouchableOpacity hitSlop={6} onPress={handlePrevMonth} style={[styles.navBtn, { backgroundColor: activeColors.bgTag }]} accessibilityLabel="이전 달">
              <Ionicons name="chevron-back" size={18} color={activeColors.textBody} />
            </TouchableOpacity>
            <TouchableOpacity hitSlop={6} onPress={handleNextMonth} style={[styles.navBtn, { backgroundColor: activeColors.bgTag }]} accessibilityLabel="다음 달">
              <Ionicons name="chevron-forward" size={18} color={activeColors.textBody} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Scope is one choice (my team or everything); league and team only
            narrow "everything", so they live behind a single filter button. */}
        <View style={styles.filterBar}>
          <View ref={coach.scope} collapsable={false} style={[styles.segment, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]} accessibilityRole="tablist">
            {[['myteam', '내 팀'], ['all', '전체']].map(([key, label], index) => {
              const selected = viewMode === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => { setSelectedDay(null); setViewMode(key); }}
                  style={[styles.segmentBtn, index > 0 && { borderLeftWidth: 1, borderLeftColor: activeColors.borderColor }, selected && { backgroundColor: primaryBg }]}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                >
                  {selected && <Ionicons name="checkmark" size={15} color={primaryInk} />}
                  <Text style={[styles.segmentText, { color: selected ? primaryInk : activeColors.textBody }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {viewMode === 'all' ? (
            <TouchableOpacity
              onPress={() => setFilterSheetVisible(true)}
              style={[styles.filterBtn, filterActive
                ? { backgroundColor: activeColors.bgTag, borderColor: inkColor }
                : { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`리그와 팀 필터, ${filterSummary}`}
            >
              <Ionicons name="options-outline" size={16} color={filterActive ? inkColor : activeColors.textMuted} />
              <Text style={[styles.filterBtnText, { color: filterActive ? inkColor : activeColors.textBody }]} numberOfLines={1}>{filterSummary}</Text>
              <Ionicons name="chevron-down" size={14} color={activeColors.textMuted} />
            </TouchableOpacity>
          ) : cleanMyTeam ? (
            <View style={styles.myTeamTag}>
              <TeamBadge teamName={cleanMyTeam} size={20} />
              <Text style={[styles.filterBtnText, { color: activeColors.textBody }]} numberOfLines={1}>{cleanMyTeam}</Text>
            </View>
          ) : null}
        </View>

        {/* 마이팀 미등록 안내 배너 */}
        {!myTeam && (
          <View style={[styles.teamNudgeBanner, { backgroundColor: 'rgba(238, 50, 36, 0.08)', borderColor: 'rgba(238, 50, 36, 0.2)' }]}>
            <Ionicons name="information-circle-outline" size={14} color={activeColors.brandRed} />
            <Text style={[styles.teamNudgeText, { color: activeColors.brandRed }]}>
              마이페이지에서 응원 구단을 등록하면 내 팀 경기만 모아볼 수 있어요!
            </Text>
          </View>
        )}


        {/* Premium Calendar Card */}
        <View
          ref={coach.calendar}
          collapsable={false}
          style={[styles.calendarCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
          {...swipePanResponder.panHandlers}
        >
          {/* Calendar Weekdays Row */}
          <View style={[styles.weekdaysRow, { borderBottomColor: activeColors.dividerColor }]}>
            <Text style={[styles.weekdayText, { color: '#D92D20' }]}>일</Text>
            <Text style={[styles.weekdayText, { color: activeColors.textMuted }]}>월</Text>
            <Text style={[styles.weekdayText, { color: activeColors.textMuted }]}>화</Text>
            <Text style={[styles.weekdayText, { color: activeColors.textMuted }]}>수</Text>
            <Text style={[styles.weekdayText, { color: activeColors.textMuted }]}>목</Text>
            <Text style={[styles.weekdayText, { color: activeColors.textMuted }]}>금</Text>
            <Text style={[styles.weekdayText, { color: isDark ? '#7CA6F8' : '#2563EB' }]}>토</Text>
          </View>

          {/* Calendar Days Grid */}
          <View style={styles.daysGrid}>
            {renderCalendarCells()}
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendMark, { backgroundColor: status.done.fg }]} />
            <Text style={[styles.legendText, { color: activeColors.textMuted }]}>직관 기록</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendMark, { backgroundColor: primaryBg }]} />
            <Text style={[styles.legendText, { color: activeColors.textMuted }]}>오늘</Text>
          </View>
          {viewMode === 'all' && (
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: activeColors.brandRed }]} />
              <Text style={[styles.legendText, { color: activeColors.textMuted }]}>{teamFilter ? '선택한 팀' : '내 팀'} 경기</Text>
            </View>
          )}
        </View>

        {/* Selected Matches List Section */}
        <View ref={coach.list} collapsable={false} style={styles.listSection}>
          <View style={styles.listHeaderRow}>
            <Text style={[styles.listHeaderTitle, { color: activeColors.textBody }]}>
              {selectedDay ? `${month + 1}월 ${selectedDay}일 ${['일', '월', '화', '수', '목', '금', '토'][new Date(year, month, selectedDay).getDay()]}요일` : `${month + 1}월 전체 일정`}
            </Text>
            {selectedDay && (
              <TouchableOpacity
                onPress={() => setSelectedDay(null)}
                style={[styles.resetBtn, { backgroundColor: activeColors.bgTag }]}
              >
                <Text style={[styles.resetBtnText, { color: activeColors.textBody }]}>전체 보기</Text>
              </TouchableOpacity>
            )}
            <Text style={[styles.matchCountBadge, { color: activeColors.textMuted }]}>
              {displayedMatches.length}경기
            </Text>
          </View>

          {displayedMatches.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>
                오늘은 잔디 구장이 쉬어가는 날! {'\n'}축구 대신 맛집이나 일지 구경은 어떠신가요?
              </Text>
            </View>
          ) : (
            // One sheet, one row per match: the opponent leads, the whole row is
            // the button, and the right edge says what's left to do.
            <View style={[styles.listSheet, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              {displayedMatches.map((match, idx) => {
                const matchLog = logs.find((l) =>
                  l.date === match.date &&
                  ((l.homeTeam === match.home && l.awayTeam === match.away) ||
                   (l.homeTeam === match.away && l.awayTeam === match.home))
                );
                const hasScore = match.homeScore !== undefined && match.homeScore !== null && match.awayScore !== undefined && match.awayScore !== null;
                const ended = match.date < todayStr || hasScore;
                const home = match.home.trim();
                const away = match.away.trim();
                const focus = teamFilter || cleanMyTeam;
                const mine = focus && (home === focus || away === focus);
                const isHome = mine && home === focus;
                const opponent = mine ? (isHome ? away : home) : null;
                const score = hasScore
                  ? (mine && !isHome ? `${match.awayScore}:${match.homeScore}` : `${match.homeScore}:${match.awayScore}`)
                  : null;
                const [y, m, d] = match.date.split('-').map(Number);
                const wd = new Date(y, m - 1, d).getDay();
                const wdColor = wd === 0 ? '#D92D20' : wd === 6 ? (isDark ? '#7CA6F8' : '#2563EB') : activeColors.textMuted;
                // Several matches on one day: the date shows once, on the first row.
                const sameDayAsPrev = idx > 0 && displayedMatches[idx - 1].date === match.date;
                return (
                  <FadeInUp key={`${match.date}-${idx}`} index={idx}>
                    {idx > 0 && <View style={[styles.rowDivider, { backgroundColor: activeColors.dividerColor }]} />}
                    <TouchableOpacity
                      style={styles.matchRow}
                      onPress={() => handleCardClick(match)}
                      activeOpacity={0.6}
                      accessibilityRole="button"
                      accessibilityLabel={`${m}월 ${d}일 ${mine ? `${opponent} ${isHome ? '홈' : '원정'}` : `${home} 대 ${away}`}${score ? `, ${score}` : ''}${matchLog ? ', 기록 완료' : ended ? ', 일지 쓰기' : ''}`}
                    >
                      <View style={styles.rowDate}>
                        {!sameDayAsPrev && (<>
                          <Text style={[styles.rowDay, { color: inkColor }]}>{String(d).padStart(2, '0')}</Text>
                          <Text style={[styles.rowWeekday, { color: wdColor }]}>{['일', '월', '화', '수', '목', '금', '토'][wd]}</Text>
                        </>)}
                      </View>
                      {mine ? (
                        <TeamBadge teamName={opponent} size={24} />
                      ) : (
                        <View style={styles.rowBadgePair}>
                          <TeamBadge teamName={home} size={20} />
                          <View style={styles.rowBadgeBack}><TeamBadge teamName={away} size={20} /></View>
                        </View>
                      )}
                      <View style={styles.rowMain}>
                        <View style={styles.rowTitleLine}>
                          <Text style={[styles.rowTitle, { color: activeColors.textBody }]} numberOfLines={1}>
                            {mine ? opponent : `${home} vs ${away}`}
                          </Text>
                          {mine && (
                            <Text style={[styles.rowHA, { color: isHome ? inkColor : activeColors.textMuted }]}>{isHome ? '홈' : '원정'}</Text>
                          )}
                        </View>
                        <Text style={[styles.rowMeta, { color: activeColors.textMuted }]} numberOfLines={1}>
                          {viewMode === 'all' ? `${match.league}리그 · ` : ''}{match.stadium} · {match.time}
                        </Text>
                      </View>
                      <View style={styles.rowEnd}>
                        {score && <Text style={[styles.rowScore, { color: inkColor }]}>{score}</Text>}
                        {matchLog ? (
                          <View style={styles.rowState}>
                            <View style={[styles.rowDoneDot, { backgroundColor: status.done.fg }]} />
                            <Text style={[styles.rowStateText, { color: status.done.fg }]}>기록 완료</Text>
                          </View>
                        ) : ended && !mine ? (
                          <Ionicons name="chevron-forward" size={14} color={activeColors.textMuted} />
                        ) : ended ? (
                          <View style={styles.rowState}>
                            <Text style={[styles.rowStateText, { color: inkColor }]}>기록하기</Text>
                            <Ionicons name="chevron-forward" size={13} color={inkColor} />
                          </View>
                        ) : (
                          <Text style={[styles.rowStateText, { color: activeColors.textMuted }]}>{getDDay(match.date)}</Text>
                        )}
                      </View>
                    </TouchableOpacity>
                  </FadeInUp>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Match Action Sheet (Modal) */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={sheetVisible}
        onRequestClose={() => setSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSheetVisible(false)}
        >
          <TouchableWithoutFeedback>
            <Animated.View
              style={[styles.modalSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: sheetTranslateY }] }]}
            >
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 }} {...sheetPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            
            {activeMatch && (
              <View style={styles.modalContent}>
                <View style={styles.sheetHeaderRow}>
                  <Text style={[styles.sheetHeaderText, { color: activeColors.textMuted }]}>
                    {activeMatch.league}리그 · {Number(activeMatch.date.substring(5, 7))}월 {Number(activeMatch.date.substring(8))}일 {activeMatch.time}
                  </Text>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기" onPress={() => setSheetVisible(false)} style={[styles.sheetCloseBtn, { backgroundColor: activeColors.bgTag }]} accessibilityLabel="닫기">
                    <Ionicons name="close" size={18} color={activeColors.textBody} />
                  </TouchableOpacity>
                </View>

                <View style={styles.sheetTeamsGrid}>
                  {[activeMatch.home, null, activeMatch.away].map((team, col) => (col === 1 ? (
                    <Text key="score" style={[styles.sheetScore, { color: inkColor }]}>
                      {activeMatch.homeScore !== undefined && activeMatch.homeScore !== null && activeMatch.awayScore !== undefined && activeMatch.awayScore !== null
                        ? `${activeMatch.homeScore} : ${activeMatch.awayScore}`
                        : '– : –'}
                    </Text>
                  ) : (
                    <View key={team} style={styles.sheetTeamCol}>
                      <TeamBadge teamName={team} size={56} />
                      <Text style={[styles.sheetTeamName, { color: activeColors.textBody }]} numberOfLines={1}>{team}</Text>
                      <Text style={[styles.sheetTeamRole, { color: activeColors.textMuted }]}>{col === 0 ? '홈' : '원정'}{team.trim() === cleanMyTeam ? ' · 내 팀' : ''}</Text>
                    </View>
                  )))}
                </View>

                <View style={[styles.sheetTable, { borderColor: activeColors.borderColor }]}>
                  <View style={[styles.sheetRow, { borderBottomColor: activeColors.borderColor }]}>
                    <Text style={[styles.sheetRowLabel, { color: activeColors.textMuted }]}>경기장</Text>
                    <Text style={[styles.sheetRowValue, { color: activeColors.textBody }]} numberOfLines={1}>{activeMatch.stadium}</Text>
                  </View>
                  {headToHead && (
                    <View style={[styles.sheetRow, { borderBottomColor: activeColors.borderColor }]}>
                      <Text style={[styles.sheetRowLabel, { color: activeColors.textMuted }]}>{headToHead.opponent} 상대 (내 직관)</Text>
                      <Text style={[styles.sheetRowValue, { color: activeColors.textBody }]}>{headToHead.wins}승 {headToHead.draws}무 {headToHead.losses}패</Text>
                    </View>
                  )}
                  <View style={[styles.sheetRow, { borderBottomWidth: 0 }]}>
                    <Text style={[styles.sheetRowLabel, { color: activeColors.textMuted }]}>기록</Text>
                    <Text style={[styles.sheetRowValue, { color: sheetHasLog ? status.done.fg : status.todo.fg }]}>{sheetHasLog ? '일지 작성 완료' : '아직 일지가 없어요'}</Text>
                  </View>
                </View>

                    {(() => {
                  const existingDiary = logs.find((l) => l.matchId === activeMatch.id);
                  if (existingDiary) {
                    return (
                      <View style={{ gap: 10, marginTop: 15, alignItems: 'center', width: '100%' }}>
                        <TouchableOpacity
                          style={[styles.modalWriteBtn, { backgroundColor: primaryBg }]}
                          onPress={() => {
                            setSheetVisible(false);
                            onViewDiaryDetail(existingDiary.id);
                          }}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.modalWriteBtnText, { color: primaryInk }]}>직관 일지 보기</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  }

                  if (!hasMatchEnded) {
                    return (
                      <View style={[styles.upcomingNotice, { backgroundColor: isDark ? 'rgba(238, 50, 36, 0.08)' : 'rgba(0, 28, 72, 0.05)', borderColor: isDark ? 'rgba(238, 50, 36, 0.2)' : 'rgba(0, 28, 72, 0.12)' }]}>
                        <Ionicons name="time-outline" size={16} color={activeColors.textMuted} />
                        <Text style={[styles.upcomingNoticeText, { color: activeColors.textMuted }]}>
                          아직 경기 전이에요. 경기가 끝난 뒤에 직관일지를 작성할 수 있어요!
                        </Text>
                      </View>
                    );
                  }

                  return (
                    <View style={{ gap: 10, marginTop: 15, alignItems: 'center', width: '100%' }}>
                      <TouchableOpacity
                        style={[styles.modalWriteBtn, { backgroundColor: primaryBg }]}
                        onPress={() => {
                          setSheetVisible(false);
                          onWriteDiary({
                            matchId: activeMatch.id,
                            date: activeMatch.date,
                            stadium: activeMatch.stadium,
                            homeTeam: activeMatch.home,
                            awayTeam: activeMatch.away,
                            homeScore: activeMatch.homeScore,
                            awayScore: activeMatch.awayScore,
                          });
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.modalWriteBtnText, { color: primaryInk }]}>직관 일지 쓰기</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })()}
              </View>
            )}
            <BottomInset />
          </Animated.View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>

      {/* Filter Bottom Sheet (division + team) */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={filterSheetVisible}
        onRequestClose={() => setFilterSheetVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setFilterSheetVisible(false)}
        >
          <TouchableWithoutFeedback>
            <Animated.View
              style={[styles.filterSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: filterTranslateY }] }]}
            >
              <View style={{ paddingTop: 14, paddingBottom: 10, alignItems: 'center' }} {...filterPanResponder.panHandlers}>
                <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
              </View>

              <View style={[styles.divisionTabBar, { borderBottomColor: activeColors.borderColor }]}>
                {DIVISION_OPTIONS.map((d) => {
                  const isActive = divisionFilter === d.key;
                  return (
                    <TouchableOpacity
                      key={d.key}
                      style={styles.divisionTabBtn}
                      onPress={() => { setDivisionFilter(d.key); setTeamFilter(''); setSelectedDay(null); }}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.divisionTabText,
                        { color: isActive ? segmentActiveColor : activeColors.textMuted }
                      ]}>
                        {d.label}
                      </Text>
                      {isActive && <View style={[styles.divisionTabUnderline, { backgroundColor: segmentActiveColor }]} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={[styles.filterSectionLabel, { color: activeColors.textMuted, marginTop: 16 }]}>팀</Text>
              <ScrollView style={styles.teamFilterScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.teamCardGrid}>
                  <TouchableOpacity
                    style={[
                      styles.teamCard,
                      { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor },
                      !teamFilter && styles.teamCardActive,
                    ]}
                    onPress={() => { setTeamFilter(''); setSelectedDay(null); }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="apps-outline" size={22} color={!teamFilter ? activeColors.brandRed : activeColors.textMuted} />
                    <Text style={[styles.teamCardText, { color: activeColors.textBody }]} numberOfLines={1}>
                      전체 팀
                    </Text>
                  </TouchableOpacity>
                  {filterableTeams.map((name) => {
                    const isActive = teamFilter === name;
                    return (
                      <TouchableOpacity
                        key={name}
                        style={[
                          styles.teamCard,
                          { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor },
                          isActive && styles.teamCardActive,
                        ]}
                        onPress={() => { setTeamFilter(isActive ? '' : name); setSelectedDay(null); }}
                        activeOpacity={0.7}
                      >
                        <TeamBadge teamName={name} size={22} />
                        <Text style={[styles.teamCardText, { color: activeColors.textBody }]} numberOfLines={1}>
                          {name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
              <BottomInset />
            </Animated.View>
          </TouchableWithoutFeedback>
        </TouchableOpacity>
      </Modal>
      <CoachMarks
        id="schedule"
        theme={theme}
        onFinish={() => {
          const back = coach.restore.current;
          if (!back) return;
          coach.restore.current = null;
          setCurrentDate(back.currentDate);
          setSelectedDay(back.selectedDay);
        }}
        steps={[
          { target: coach.calendar, scrollRef: coach.scroll, scrollOffset: 160, title: '달력에서 경기 일정을 봐요', body: '내 팀 경기가 날짜마다 홈·원정으로 표시돼요. 날짜를 누르면 그날 경기만 모아 볼 수 있어요.' },
          {
            target: coach.list,
            scrollRef: coach.scroll,
            scrollOffset: 24,
            // Off-season (no matches this month): show a busy month while
            // explaining the list, then go back when the guide ends.
            before: () => {
              if (monthMatches.length > 0) return false;
              const busy = busyMonth(matchesSource, (m) => viewMode !== 'myteam' || isMatchOfSelectedTeams(m));
              if (!busy) return false;
              coach.restore.current = { currentDate, selectedDay };
              setSelectedDay(null);
              setCurrentDate(new Date(busy.year, busy.month, 1));
              return true;
            },
            title: '여기서 직관 일지를 써요', body: '아래 경기 목록에서 다녀온 경기를 누르면 바로 직관 일지를 쓸 수 있어요.' },
          { target: coach.scope, scrollRef: coach.scroll, scrollOffset: 0, title: '다른 팀 일정도 볼 수 있어요', body: '위쪽 ‘전체’를 누르면 K리그 모든 팀의 일정을 한눈에 볼 수 있어요.' },
        ]}
      />
    </View>
  );
}

const redesign = {
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, paddingLeft: 16, paddingRight: 4, paddingVertical: 10, marginBottom: 16 },
  nudgeMeta: { color: '#C7D2E5', fontSize: 12, fontWeight: '700' },
  nudgeTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', marginTop: 2 },
  nudgeBtn: { backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  nudgeBtnText: { fontSize: 14, fontWeight: '800' },
  nudgeClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scrollContainer: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, paddingTop: 8, paddingBottom: 10 },
  monthTitleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  monthBig: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  yearSmall: { fontSize: 15, fontWeight: '700' },
  monthActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  todayBtn: { height: 36, paddingHorizontal: 12, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center' },
  todayBtnText: { fontSize: 13, fontWeight: '700' },
  navBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  filterBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, paddingBottom: 12 },
  segment: { flexDirection: 'row', height: 40, borderWidth: 1, borderRadius: Radius.pill, overflow: 'hidden' },
  segmentBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minWidth: 76, paddingHorizontal: 14 },
  segmentText: { fontSize: 14, fontWeight: '800' },
  filterBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: Radius.pill, borderWidth: 1 },
  filterBtnText: { flexShrink: 1, fontSize: 13, fontWeight: '700' },
  myTeamTag: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, paddingHorizontal: 6 },
  chipRow: { gap: 6, paddingHorizontal: 4, paddingBottom: 12 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: Radius.pill, borderWidth: 1, justifyContent: 'center' },
  chipWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipText: { fontSize: 13, fontWeight: '700' },
  teamNudgeBanner: { borderRadius: Radius.md },
  calendarCard: { borderWidth: 1, borderRadius: Radius.calendar, paddingHorizontal: 8, paddingTop: 12, paddingBottom: 8, shadowOpacity: 0, elevation: 0 },
  weekdaysRow: { borderBottomWidth: 0, paddingBottom: 6, marginBottom: 0 },
  weekdayText: { fontSize: 11, fontWeight: '700' },
  // 5 top + 28 day + 2 + 18 badge + 2 + 12 label = 67, so the label stays inside the selected fill.
  dayCellContainer: { height: 70, borderRadius: 12, justifyContent: 'flex-start', alignItems: 'center', paddingTop: 5, gap: 2, marginVertical: 1 },
  dayCircle: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 13 },
  haText: { fontSize: 10, lineHeight: 12, fontWeight: '800' },
  dotIndicator: { position: 'relative', bottom: 0, marginTop: 4 },
  legendRow: { flexDirection: 'row', gap: 16, paddingHorizontal: 8, paddingTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendMark: { width: 12, height: 12, borderRadius: 6 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  legendText: { fontSize: 12, fontWeight: '600' },
  listSection: { marginTop: 18 },
  listHeaderRow: { paddingHorizontal: 4 },
  listHeaderTitle: { fontSize: 16, fontWeight: '900' },
  resetBtn: { borderRadius: Radius.pill, minHeight: 30, justifyContent: 'center' },
  emptyCard: { borderRadius: Radius.card },
  matchCard: { borderWidth: 1, borderRadius: Radius.card, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 10 },
  listSheet: { borderWidth: 1, borderRadius: Radius.card, overflow: 'hidden' },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 14 },
  rowDivider: { height: 1, marginLeft: 66 },
  rowDate: { width: 28, alignItems: 'center' },
  rowDay: { fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  rowWeekday: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  rowBadgePair: { width: 24, height: 24 },
  rowBadgeBack: { position: 'absolute', right: -6, bottom: -4 },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowTitle: { fontSize: 15, fontWeight: '800', flexShrink: 1 },
  rowHA: { fontSize: 11, fontWeight: '800' },
  rowMeta: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  rowEnd: { alignItems: 'flex-end', gap: 2, minWidth: 56 },
  rowScore: { fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] },
  rowState: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowDoneDot: { width: 6, height: 6, borderRadius: 3 },
  rowStateText: { fontSize: 12, fontWeight: '800' },
  cardMetaRow: { marginBottom: 12, gap: 8 },
  kickoffText: { flex: 1, fontSize: 12, fontWeight: '600' },
  statusChip: { height: 24, paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center' },
  statusChipText: { fontSize: 11, fontWeight: '800' },
  teamsGridRow: { paddingVertical: 0 },
  teamCol: { gap: 8 },
  teamNameLabel: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  vsText: { fontSize: 18, fontWeight: '900', marginHorizontal: 10 },
  cardFooterRow: { marginTop: 12, paddingTop: 12, gap: 10 },
  stadiumText: { fontSize: 12 },
  cardAction: { height: 36, paddingHorizontal: 14, borderRadius: Radius.sm, justifyContent: 'center' },
  cardActionText: { fontSize: 13, fontWeight: '800' },
  modalOverlay: { backgroundColor: 'rgba(11, 31, 69, 0.42)' },
  modalSheet: { borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, paddingTop: 30, paddingHorizontal: 20, paddingBottom: 28 },
  filterSheet: { borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet },
  modalHeaderDrag: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD' },
  modalContent: { alignItems: 'stretch', gap: 16 },
  sheetHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetHeaderText: { fontSize: 13, fontWeight: '700' },
  sheetCloseBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sheetTeamsGrid: { flexDirection: 'row', alignItems: 'center' },
  sheetTeamCol: { flex: 1, alignItems: 'center', gap: 8 },
  sheetTeamName: { fontSize: 15, fontWeight: '700', maxWidth: 120 },
  sheetTeamRole: { fontSize: 11, fontWeight: '600' },
  sheetScore: { fontSize: 30, fontWeight: '900', marginHorizontal: 6 },
  sheetTable: { borderWidth: 1, borderRadius: 16 },
  sheetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1 },
  sheetRowLabel: { fontSize: 14, fontWeight: '500' },
  sheetRowValue: { fontSize: 14, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  upcomingNotice: { borderRadius: Radius.md, padding: 14, marginTop: 0 },
  modalWriteBtn: { width: '100%', height: 54, borderRadius: Radius.md, shadowOpacity: 0, elevation: 0 },
  modalWriteBtnText: { fontSize: 15, fontWeight: '900' },
  teamCard: { borderRadius: Radius.md },
  divisionTabUnderline: { height: 3, borderRadius: 2 },
};

const baseStyles = {
  scrollContainer: {
    padding: 16,
    paddingBottom: 30,
  },
  viewModeToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
    marginBottom: 10,
  },
  viewModeBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
  },
  viewModeBtnActive: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  viewModeBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  teamNudgeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  teamNudgeText: {
    flex: 1,
    fontSize: 10.5,
    fontWeight: '700',
    lineHeight: 14,
  },
  divisionTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginBottom: 14,
  },
  divisionTabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
  },
  divisionTabText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  divisionTabUnderline: {
    position: 'absolute',
    bottom: -1,
    left: 16,
    right: 16,
    height: 2,
    borderRadius: 1,
  },
  filterTriggerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginBottom: 10,
  },
  filterTriggerText: {
    fontSize: 11.5,
    fontWeight: '800',
    maxWidth: 160,
  },
  filterActiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  filterSheet: {
    ...webContentWidth,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingBottom: 30,
    maxHeight: height * 0.75,
  },
  filterSectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
  },
  teamFilterScroll: {
    maxHeight: height * 0.4,
  },
  teamCardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 10,
  },
  teamCard: {
    width: '31%',
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  teamCardActive: {
    borderColor: '#EE3224',
    borderWidth: 2,
  },
  teamCardText: {
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: 6,
    textAlign: 'center',
    width: '100%',
  },
  calendarCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  calendarNavHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '900',
  },
  monthTitleText: {
    fontSize: 15,
    fontWeight: '900',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    borderBottomWidth: 1,
    paddingBottom: 6,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  dayCellContainer: {
    width: '14.28%',
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 1,
    position: 'relative',
  },
  dayText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  mutedText: {
    color: '#CBD5E1',
    opacity: 0.5,
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  haBadge: {
    position: 'absolute',
    bottom: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
  },
  logBadge: {
    position: 'absolute',
    top: 5,
    right: 9,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    backgroundColor: '#FBC02D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logBadgeEmoji: {
    fontSize: 8,
    lineHeight: 9,
  },
  dotIndicator: {
    position: 'absolute',
    bottom: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotIndicatorFav: {
    backgroundColor: '#EE3224',
    shadowColor: '#EE3224',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 3,
  },
  haBadgeText: {
    color: '#ffffff',
    fontSize: 7,
    fontWeight: '900',
  },
  listSection: {
    marginTop: 20,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  listHeaderTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    flex: 1,
  },
  resetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginRight: 8,
  },
  resetBtnText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  matchCountBadge: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },
  matchCard: {
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  cardHighlighted: {
    borderColor: '#EE3224',
    borderWidth: 1.8,
  },
  cardMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  leagueBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  leagueBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  kickoffText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  teamsGridRow: {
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
  teamNameLabel: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  teamNameLabelFiltered: {
    fontWeight: '900',
  },
  vsText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#EE3224',
    marginHorizontal: 16,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    borderTopWidth: 1,
    paddingTop: 8,
  },
  stadiumText: {
    fontSize: 11,
    fontWeight: '600',
  },
  ddayBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  ddayText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '900',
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
  modalContent: {
    alignItems: 'center',
    width: '100%',
  },
  modalTeamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginVertical: 10,
  },
  modalTeamText: {
    fontSize: 15,
    fontWeight: '800',
  },
  modalVsText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#EE3224',
  },
  modalStadiumText: {
    fontSize: 12,
    fontWeight: '600',
    marginVertical: 6,
  },
  futureAlertBox: {
    width: '100%',
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(238, 50, 36, 0.08)',
    marginTop: 15,
    alignItems: 'center',
  },
  futureAlertText: {
    color: '#EE3224',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  pastWriteBox: {
    width: '100%',
    alignItems: 'center',
    marginTop: 15,
  },
  pastAlertText: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  upcomingNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    marginTop: 15,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  upcomingNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 17,
  },
  modalWriteBtn: {
    width: '80%',
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  modalWriteBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
  },
  modalCloseBtn: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  modalCloseBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  ddayWidget: {
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 3,
  },
  ddayHeaderLeft: {
    alignItems: 'flex-start',
  },
  ddayTitleText: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 9.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  ddayCountdownText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
  },
  ddayHeaderRight: {
    alignItems: 'flex-end',
    flex: 1,
    marginLeft: 15,
  },
  ddayMatchTeamsText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 4,
  },
  ddayMatchMetaText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
  },
  logIndicatorDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
    marginTop: 2,
    alignSelf: 'center',
  },
  loggedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  myTeamBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  myTeamBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
  },
  loggedBadgeText: {
    color: '#10B981',
    fontSize: 9,
    fontWeight: '900',
  },
};

const styles = StyleSheet.create(restyle(baseStyles, redesign));
