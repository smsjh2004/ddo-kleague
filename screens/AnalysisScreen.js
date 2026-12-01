import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  SafeAreaView,
  Dimensions,
  Modal,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { Colors } from '../constants/Colors';
import ProgressRing from '../components/ui/ProgressRing';
import { Accent } from '../constants/theme';
import { webContentWidth } from '../constants/sharedStyles';
import TeamBadge from '../components/TeamBadge';
import { LEAGUE_TEAMS } from '../constants/TeamData';
import { getTodayString } from '../utils/date';
import { storage } from '../utils/storage';
import { calculateOutcome } from '../utils/achievements';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import useDragReorder from '../hooks/useDragReorder';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { restyle } from '../utils/restyle';

const { width } = Dimensions.get('window');

const CONFIG_ROW_HEIGHT = 56;

const DEFAULT_CARD_ORDER = ['overall', 'form', 'monthly', 'opponent', 'stadium', 'companion', 'weather', 'referee'];
const CARD_ORDER_KEY = 'kleague_analysis_card_order';
const HIDDEN_CARDS_KEY = 'kleague_analysis_hidden_cards';
const STATS_FILTER_KEY = 'kleague_analysis_stats_filter';

const CARD_LABELS = {
  overall: '요약',
  form: '최근 흐름',
  monthly: '월별 직관 횟수',
  opponent: '상대 구단별 전적',
  stadium: '경기장별 승률',
  companion: '직관 메이트',
  weather: '날씨별 승률',
  referee: '심판 판정',
};

export default function AnalysisScreen({ theme = 'light', logs = [], myTeam }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const segmentActiveColor = isDark ? activeColors.brandRed : activeColors.brandNavy;

  const [opponentModalVisible, setOpponentModalVisible] = useState(false);
  const [companionModalVisible, setCompanionModalVisible] = useState(false);
  const [stadiumModalVisible, setStadiumModalVisible] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    opponent: true,
    stadium: true,
    companion: true,
    weather: true,
    referee: true,
  });
  const toggleSection = (key) => setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // "통계 구성" - lets the user reorder the stat cards and hide the ones they don't care about
  const [cardOrder, setCardOrder] = useState(DEFAULT_CARD_ORDER);
  const [hiddenCards, setHiddenCards] = useState([]);
  const [configVisible, setConfigVisible] = useState(false);

  // Filter toggle - 'all' shows every attended match, 'my' narrows every stat
  // card down to matches where myTeam actually played (attended-but-neutral
  // matches otherwise dilute a fan's own team stats).
  const [statsFilter, setStatsFilter] = useState('all'); // 'all' | 'my'

  useEffect(() => {
    storage.getItem(CARD_ORDER_KEY, DEFAULT_CARD_ORDER).then((saved) => {
      const isValid = Array.isArray(saved) &&
        saved.length === DEFAULT_CARD_ORDER.length &&
        DEFAULT_CARD_ORDER.every((k) => saved.includes(k));
      setCardOrder(isValid ? saved : DEFAULT_CARD_ORDER);
    });
    storage.getItem(HIDDEN_CARDS_KEY, []).then((saved) => {
      setHiddenCards(Array.isArray(saved) ? saved : []);
    });
    storage.getItem(STATS_FILTER_KEY, 'all').then((saved) => {
      setStatsFilter(saved === 'my' ? 'my' : 'all');
    });
  }, []);

  const setStatsFilterMode = (mode) => {
    setStatsFilter(mode);
    storage.setItem(STATS_FILTER_KEY, mode);
  };

  const cleanMyTeamForFilter = (myTeam || '').trim();
  // Toggle is only meaningful once a log exists for a match myTeam wasn't in -
  // otherwise "마이팀"/"전체" show identical data, so hide the control entirely.
  const hasNeutralMatch = cleanMyTeamForFilter && logs.some(
    (log) => log.homeTeam.trim() !== cleanMyTeamForFilter && log.awayTeam.trim() !== cleanMyTeamForFilter
  );
  const filteredLogs = statsFilter === 'my' && cleanMyTeamForFilter
    ? logs.filter((log) => log.homeTeam.trim() === cleanMyTeamForFilter || log.awayTeam.trim() === cleanMyTeamForFilter)
    : logs;

  const moveCard = (key, direction) => {
    const index = cardOrder.indexOf(key);
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= cardOrder.length) return;
    const next = [...cardOrder];
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
    setCardOrder(next);
    storage.setItem(CARD_ORDER_KEY, next);
  };

  const toggleCardHidden = (key) => {
    const next = hiddenCards.includes(key)
      ? hiddenCards.filter((k) => k !== key)
      : [...hiddenCards, key];
    setHiddenCards(next);
    storage.setItem(HIDDEN_CARDS_KEY, next);
  };

  // Drag-to-reorder for the "통계 구성" list, via the "⋮" handle on each row.
  const { dragKey, dragY, getDragResponder } = useDragReorder(
    cardOrder, setCardOrder, CONFIG_ROW_HEIGHT, CARD_ORDER_KEY
  );

  const { translateY: opponentTranslateY, panResponder: opponentPanResponder } =
    useSwipeDismissModal(() => setOpponentModalVisible(false));

  const { translateY: companionTranslateY, panResponder: companionPanResponder } =
    useSwipeDismissModal(() => setCompanionModalVisible(false));

  const { translateY: stadiumTranslateY, panResponder: stadiumPanResponder } =
    useSwipeDismissModal(() => setStadiumModalVisible(false));

  // All match-outcome-derived stats below are recomputed from filteredLogs via
  // 7+ separate passes - memoized so dragging a card handle (which only
  // changes cardOrder state) doesn't re-run every pass on every frame.
  const derivedStats = useMemo(() => {
    // 1. Overall Stats calculations
    const totalMatches = filteredLogs.length;
    let wins = 0;
    let draws = 0;
    let losses = 0;

    filteredLogs.forEach((log) => {
      const outcome = calculateOutcome(log, myTeam);
      if (outcome === '승') wins++;
      else if (outcome === '무') draws++;
      else if (outcome === '패') losses++;
    });

    const winRate = totalMatches > 0 ? ((wins / totalMatches) * 100).toFixed(1) : '0.0';

    // Home vs Away Stats
    let homeMatches = 0, homeWins = 0, homeDraws = 0, homeLosses = 0;
    let awayMatches = 0, awayWins = 0, awayDraws = 0, awayLosses = 0;

    filteredLogs.forEach((log) => {
      const outcome = calculateOutcome(log, myTeam);
      const isHome = log.homeTeam.trim() === myTeam.trim();
      if (isHome) {
        homeMatches++;
        if (outcome === '승') homeWins++;
        else if (outcome === '무') homeDraws++;
        else if (outcome === '패') homeLosses++;
      } else {
        awayMatches++;
        if (outcome === '승') awayWins++;
        else if (outcome === '무') awayDraws++;
        else if (outcome === '패') awayLosses++;
      }
    });

    const homeWinRate = homeMatches > 0 ? ((homeWins / homeMatches) * 100).toFixed(1) : '0.0';
    const awayWinRate = awayMatches > 0 ? ((awayWins / awayMatches) * 100).toFixed(1) : '0.0';

    // 2. Recent 10 Matches (Form Guide)
    const recentLogs = [...filteredLogs].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10).reverse();

    // 3. Monthly Attendances Chart data
    const monthlyData = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, count: 0 }));
    filteredLogs.forEach((log) => {
      if (log.date) {
        const m = parseInt(log.date.split('-')[1]);
        if (m >= 1 && m <= 12) {
          monthlyData[m - 1].count++;
        }
      }
    });

    const maxMonthlyCount = Math.max(...monthlyData.map((d) => d.count), 1);

    // 4. Opponent Leaderboard
    const opponentMap = {};
    filteredLogs.forEach((log) => {
      const opponent = log.homeTeam.trim() === myTeam.trim() ? log.awayTeam.trim() : log.homeTeam.trim();
      if (!opponentMap[opponent]) {
        opponentMap[opponent] = { wins: 0, draws: 0, losses: 0, total: 0 };
      }
      const outcome = calculateOutcome(log, myTeam);
      opponentMap[opponent].total++;
      if (outcome === '승') opponentMap[opponent].wins++;
      else if (outcome === '무') opponentMap[opponent].draws++;
      else if (outcome === '패') opponentMap[opponent].losses++;
    });

    const leaderboard = Object.keys(opponentMap).map((name) => {
      const stats = opponentMap[name];
      const wr = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0;
      return { name, ...stats, winRate: wr };
    });

    leaderboard.sort((a, b) => b.winRate - a.winRate || b.total - a.total);

    // 5. Stadium win-rate leaderboard
    const stadiumMap = {};
    filteredLogs.forEach((log) => {
      const stadiumName = (log.stadium || '경기장 미상').trim() || '경기장 미상';
      if (!stadiumMap[stadiumName]) {
        stadiumMap[stadiumName] = { wins: 0, draws: 0, losses: 0, total: 0 };
      }
      const outcome = calculateOutcome(log, myTeam);
      stadiumMap[stadiumName].total++;
      if (outcome === '승') stadiumMap[stadiumName].wins++;
      else if (outcome === '무') stadiumMap[stadiumName].draws++;
      else if (outcome === '패') stadiumMap[stadiumName].losses++;
    });

    const stadiumStatsList = Object.keys(stadiumMap).map((name) => {
      const stats = stadiumMap[name];
      const wr = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0;
      return { name, ...stats, winRate: wr };
    }).sort((a, b) => b.winRate - a.winRate || b.total - a.total);

    // 6. Companion analysis
    const companionMap = {};
    filteredLogs.forEach((log) => {
      const companionName = (log.companion || '혼관').trim() || '혼관';
      if (!companionMap[companionName]) {
        companionMap[companionName] = { wins: 0, draws: 0, losses: 0, total: 0 };
      }
      const outcome = calculateOutcome(log, myTeam);
      companionMap[companionName].total++;
      if (outcome === '승') companionMap[companionName].wins++;
      else if (outcome === '무') companionMap[companionName].draws++;
      else if (outcome === '패') companionMap[companionName].losses++;
    });

    const companionStatsList = Object.keys(companionMap).map((name) => {
      const stats = companionMap[name];
      const wr = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0;
      return { name, ...stats, winRate: wr };
    }).sort((a, b) => b.winRate - a.winRate || b.total - a.total);

    const candidates = companionStatsList.filter(c => c.total >= 1);
    let defeatTotem = null;
    if (candidates.length > 0) {
      defeatTotem = [...candidates].sort((a, b) => a.winRate - b.winRate || b.total - a.total)[0];
    }

    // 7. Weather analysis
    const weatherMap = {
      '☀️맑음': { wins: 0, draws: 0, losses: 0, total: 0 },
      '☁️흐림': { wins: 0, draws: 0, losses: 0, total: 0 },
      '🌧️비': { wins: 0, draws: 0, losses: 0, total: 0 },
      '❄️눈': { wins: 0, draws: 0, losses: 0, total: 0 },
    };

    filteredLogs.forEach((log) => {
      const w = log.weather || '☀️맑음';
      if (!weatherMap[w]) {
        weatherMap[w] = { wins: 0, draws: 0, losses: 0, total: 0 };
      }
      const outcome = calculateOutcome(log, myTeam);
      weatherMap[w].total++;
      if (outcome === '승') weatherMap[w].wins++;
      else if (outcome === '무') weatherMap[w].draws++;
      else if (outcome === '패') weatherMap[w].losses++;
    });

    const weatherStatsList = Object.keys(weatherMap).map((wName) => {
      const stats = weatherMap[wName];
      const wr = stats.total > 0 ? (stats.wins / stats.total) * 100 : 0;
      return { name: wName, ...stats, winRate: wr };
    });

    const weatherCandidates = weatherStatsList.filter(w => w.total >= 1);
    let bestWeather = null;
    if (weatherCandidates.length > 0) {
      bestWeather = [...weatherCandidates].sort((a, b) => b.winRate - a.winRate || b.total - a.total)[0];
    }

    return {
      totalMatches, wins, draws, losses, winRate,
      homeMatches, homeWins, homeDraws, homeLosses, awayMatches, awayWins, awayDraws, awayLosses,
      homeWinRate, awayWinRate, recentLogs, monthlyData, maxMonthlyCount,
      leaderboard, stadiumStatsList, companionStatsList, defeatTotem,
      weatherStatsList, bestWeather,
    };
  }, [filteredLogs, myTeam]);

  const {
    totalMatches, wins, draws, losses, winRate,
    homeMatches, homeWins, homeDraws, homeLosses, awayMatches, awayWins, awayDraws, awayLosses,
    homeWinRate, awayWinRate, recentLogs, monthlyData, maxMonthlyCount,
    leaderboard, stadiumStatsList, companionStatsList, defeatTotem,
    weatherStatsList, bestWeather,
  } = derivedStats;

  const currentMonthNum = parseInt(getTodayString().split('-')[1]);

  // Circular progress calculations (clockwise from 12 o'clock)
  const wrNum = parseFloat(winRate);
  const rightAngle = wrNum <= 50 ? (wrNum * 3.6) - 180 : 0;
  const leftAngle = wrNum > 50 ? ((wrNum - 50) * 3.6) - 180 : -180;
  const winColor = isDark ? activeColors.brandRed : activeColors.brandNavy;
  const baseColor = activeColors.bgTag;

  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const withJosa = (name) => {
    const code = name.charCodeAt(name.length - 1) - 0xAC00;
    return `${name}${code >= 0 && code <= 11171 && code % 28 !== 0 ? '과' : '와'}`;
  };
  const WEATHER = {
    맑음: { icon: 'sunny-outline', phrase: '맑은 날' },
    흐림: { icon: 'cloud-outline', phrase: '흐린 날' },
    비: { icon: 'rainy-outline', phrase: '비 오는 날' },
    눈: { icon: 'snow-outline', phrase: '눈 오는 날' },
  };
  const weatherLabel = (name) => name.replace(/[^\uAC00-\uD7A3a-zA-Z0-9 ]/g, '').trim() || name;
  const renderInsight = (text) => (
    <View style={[styles.insight, { backgroundColor: activeColors.bgBody }]}>
      <Ionicons name="bulb-outline" size={16} color={ink} />
      <Text style={[styles.insightText, { color: activeColors.textBody }]}>{text}</Text>
    </View>
  );
  const visitedStadiums = new Set(filteredLogs.map((l) => l.stadium).filter(Boolean)).size;

  const renderConfigControls = (key) => (
    <View style={styles.reorderControls}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="위로 이동"
        onPress={() => moveCard(key, 'up')}
        disabled={cardOrder.indexOf(key) === 0}
        style={styles.moveBtn}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Ionicons name="chevron-up" size={16} color={cardOrder.indexOf(key) === 0 ? activeColors.borderColor : activeColors.textBody} />
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="아래로 이동"
        onPress={() => moveCard(key, 'down')}
        disabled={cardOrder.indexOf(key) === cardOrder.length - 1}
        style={styles.moveBtn}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Ionicons name="chevron-down" size={16} color={cardOrder.indexOf(key) === cardOrder.length - 1 ? activeColors.borderColor : activeColors.textBody} />
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={hiddenCards.includes(key) ? '카드 보이기' : '카드 숨기기'}
        onPress={() => toggleCardHidden(key)}
        style={styles.moveBtn}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      >
        <Ionicons
          name={hiddenCards.includes(key) ? 'eye-off-outline' : 'eye-outline'}
          size={16}
          color={hiddenCards.includes(key) ? activeColors.brandRed : activeColors.textBody}
        />
      </TouchableOpacity>
    </View>
  );

  const renderOverallCard = () => (
    <View key="overall" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <View style={styles.summaryTop}>
        <ProgressRing
          value={Number(winRate)}
          size={104}
          stroke={12}
          color={isDark ? Accent.orange : winColor}
          track={activeColors.bgTag}
          label={`${Math.round(Number(winRate))}%`}
          labelColor={ink}
        />
        <View style={styles.summaryCol}>
          <Text style={[styles.summaryEyebrow, { color: activeColors.textMuted }]}>직관 승률</Text>
          <Text style={[styles.summaryBig, { color: ink }]}>{totalMatches}경기</Text>
          <View style={[styles.wdlBar, { backgroundColor: activeColors.bgTag }]}>
            {wins > 0 && <View style={{ flex: wins, backgroundColor: winColor }} />}
            {draws > 0 && <View style={{ flex: draws, backgroundColor: '#98A2B3' }} />}
            {losses > 0 && <View style={{ flex: losses, backgroundColor: '#EE3224' }} />}
          </View>
          <Text style={[styles.summarySub, { color: activeColors.textMuted }]}>{wins}승 · {draws}무 · {losses}패</Text>
        </View>
      </View>
      <View style={styles.miniGrid}>
        {[
          ['홈', `${Math.round(Number(homeWinRate))}%`, `${homeWins}승 ${homeDraws}무 ${homeLosses}패`],
          ['원정', `${Math.round(Number(awayWinRate))}%`, `${awayWins}승 ${awayDraws}무 ${awayLosses}패`],
          ['방문 구장', `${visitedStadiums}곳`, '구장 빙고'],
        ].map(([label, value, sub]) => (
          <View key={label} style={[styles.miniCell, { backgroundColor: activeColors.bgBody }]}>
            <Text style={[styles.miniLabel, { color: activeColors.textMuted }]}>{label}</Text>
            <Text style={[styles.miniValue, { color: ink }]}>{value}</Text>
            <Text style={[styles.miniSub, { color: activeColors.textMuted }]} numberOfLines={1}>{sub}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  const renderFormCard = () => (
    <View key="form" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <View style={styles.cardHeaderRow}>
        <Text style={[styles.cardTitle, { color: ink, marginBottom: 0 }]}>최근 흐름</Text>
        <Text style={[styles.cardHeaderSub, { color: activeColors.textMuted }]}>최근 10경기</Text>
      </View>
      {recentLogs.length === 0 ? (
        <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>기록된 경기가 없어요.</Text>
      ) : (
        <View style={styles.formRow}>
          {recentLogs.map((log, i) => {
            const outcome = calculateOutcome(log, myTeam);
            const tone = outcome === '승'
              ? { bg: winColor, fg: isDark ? '#0E1116' : '#FFFFFF' }
              : outcome === '패' ? { bg: isDark ? 'rgba(240, 68, 56, 0.18)' : '#FEF3F2', fg: isDark ? '#FDA29B' : '#B42318' } : { bg: activeColors.bgTag, fg: activeColors.textMuted };
            return (
              <View key={i} style={[styles.formCircle, { backgroundColor: tone.bg }]}>
                <Text style={[styles.formCircleText, { color: tone.fg }]}>{outcome}</Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );

  const renderMonthlyCard = () => {
    const getYTicks = () => {
      const ticks = [];
      const step = maxMonthlyCount > 5 ? Math.ceil(maxMonthlyCount / 4) : 1;
      for (let i = maxMonthlyCount; i >= 0; i -= step) {
        ticks.push(i);
      }
      if (ticks[ticks.length - 1] !== 0) {
        ticks.push(0);
      }
      return Array.from(new Set(ticks)).sort((a, b) => b - a);
    };
    const yTicks = getYTicks();
    const accentColor = isDark ? activeColors.brandRed : activeColors.brandNavy;
    const dimTint = isDark ? '#EE3224' : '#001C48';

    return (
      <View key="monthly" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
        <Text style={[styles.cardTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>월별 직관 횟수</Text>

        <View style={styles.chartWrapper}>
          {/* Y Axis Guide Ticks */}
          <View style={styles.yAxisContainer}>
            {yTicks.map((tick) => (
              <Text key={tick} style={[styles.yAxisTickText, { color: activeColors.textMuted }]}>
                {tick}
              </Text>
            ))}
          </View>

          {/* Bars area, with dashed horizontal guide lines behind it for easier reading */}
          <View style={styles.chartBarsArea}>
            {yTicks.map((tick) => (
              <View
                key={`grid-${tick}`}
                style={[
                  styles.chartGridLine,
                  {
                    borderTopColor: activeColors.dividerColor,
                    bottom: maxMonthlyCount > 0 ? `${(tick / maxMonthlyCount) * 100}%` : 0,
                  },
                ]}
              />
            ))}
            <View style={styles.chartBarsRow}>
              {monthlyData.map((d) => {
                const barHeight = maxMonthlyCount > 0 ? (d.count / maxMonthlyCount) * 120 : 0;
                const hasCount = d.count > 0;
                const isCurrentMonth = d.month === currentMonthNum;
                return (
                  <View key={d.month} style={styles.barCol}>
                    {/* Value label positions against this track-only wrapper (not the whole
                        column), so its `bottom` offset can't land inside the bar fill on tall bars -
                        it used to measure against barCol's full height (track + month label below it),
                        which pulled the label down into the fill on near-max bars. */}
                    <View style={styles.barTrackWrap}>
                      <View style={[styles.barTrack, { backgroundColor: activeColors.bgTag }]}>
                        {hasCount && (
                          <View
                            style={[
                              styles.barFill,
                              {
                                height: barHeight,
                                backgroundColor: isCurrentMonth ? accentColor : dimTint,
                              },
                            ]}
                          />
                        )}
                      </View>
                      {hasCount && (
                        // Fixed at the top of the 120px track (not barHeight-relative) so every
                        // month's count lines up in one row instead of drifting to whatever
                        // height that month's own bar happens to reach.
                        <Text style={[styles.barValueText, { color: isCurrentMonth ? accentColor : activeColors.textMuted, bottom: 124 }]}>
                          {d.count}
                        </Text>
                      )}
                    </View>
                    <Text style={[
                      styles.monthLabelText,
                      { color: isCurrentMonth ? accentColor : activeColors.textMuted },
                      isCurrentMonth && { fontWeight: '900' },
                    ]}>
                      {d.month}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderOpponentCard = () => (
    <View key="opponent" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <TouchableOpacity style={styles.sectionToggleHeader} onPress={() => toggleSection('opponent')} activeOpacity={0.7}>
        <Text style={[styles.cardTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy, marginBottom: 0 }]}>상대 구단별 전적</Text>
        <Ionicons name={expandedSections.opponent ? 'chevron-up' : 'chevron-down'} size={18} color={activeColors.textMuted} />
      </TouchableOpacity>
      {expandedSections.opponent && (leaderboard.length === 0 ? (
        <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>전적 정보가 없습니다.</Text>
      ) : (
        <View style={styles.leaderboardList}>
          {leaderboard.slice(0, 5).map((item, idx) => {
            return (
              <View key={item.name} style={[styles.leaderboardRow, { borderBottomColor: activeColors.borderColor }]}>
                {/* Rank & Emblem */}
                <View style={styles.leaderboardLeft}>
                  <Text style={[styles.rankText, { color: activeColors.textMuted }]}>
                    {idx + 1}
                  </Text>
                  <TeamBadge teamName={item.name} size={20} />
                </View>

                {/* Team Name & Progress Bar */}
                <View style={styles.leaderboardCenter}>
                  <Text style={[styles.leaderboardTeamName, { color: activeColors.textBody }]}>
                    {item.name}
                  </Text>
                  <View style={[styles.progressBarTrack, { backgroundColor: isDark ? '#2E2E35' : '#E0E0E0' }]}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${item.winRate}%`,
                          backgroundColor: isDark ? activeColors.brandRed : '#001C48',
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Stats details */}
                <View style={styles.leaderboardRight}>
                  <Text style={[styles.leaderboardWinRateText, { color: isDark ? activeColors.brandRed : activeColors.brandNavy }]}>
                    {item.winRate.toFixed(0)}%
                  </Text>
                  <Text style={[styles.leaderboardStatsDetail, { color: activeColors.textMuted }]}>
                    {item.total}전 {item.wins}승 {item.draws}무 {item.losses}패
                  </Text>
                </View>
              </View>
            );
          })}

          {leaderboard.length > 5 && (
            <TouchableOpacity
              style={{
                paddingVertical: 12,
                alignItems: 'center',
                justifyContent: 'center',
                borderTopWidth: 1,
                borderTopColor: activeColors.borderColor,
                marginTop: 8,
              }}
              onPress={() => setOpponentModalVisible(true)}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? activeColors.brandRed : activeColors.brandNavy }}>
                전체 보기
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );

  const renderStadiumCard = () => (
    <View key="stadium" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <TouchableOpacity style={styles.sectionToggleHeader} onPress={() => toggleSection('stadium')} activeOpacity={0.7}>
        <Text style={[styles.cardTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy, marginBottom: 0 }]}>경기장별 승률</Text>
        <Ionicons name={expandedSections.stadium ? 'chevron-up' : 'chevron-down'} size={18} color={activeColors.textMuted} />
      </TouchableOpacity>
      {expandedSections.stadium && (stadiumStatsList.length === 0 ? (
        <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>경기장 기록이 없습니다.</Text>
      ) : (
        <View style={styles.leaderboardList}>
          {stadiumStatsList.slice(0, 5).map((item, idx) => (
            <View key={item.name} style={[styles.leaderboardRow, { borderBottomColor: activeColors.borderColor }]}>
              <View style={styles.leaderboardLeft}>
                <Text style={[styles.rankText, { color: activeColors.textMuted }]}>
                  {idx + 1}
                </Text>
                <Ionicons name="location" size={18} color={isDark ? activeColors.brandRed : activeColors.brandNavy} />
              </View>

              <View style={styles.leaderboardCenter}>
                <Text style={[styles.leaderboardTeamName, { color: activeColors.textBody }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={[styles.progressBarTrack, { backgroundColor: isDark ? '#2E2E35' : '#E0E0E0' }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${item.winRate}%`,
                        backgroundColor: isDark ? activeColors.brandRed : '#001C48',
                      },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.leaderboardRight}>
                <Text style={[styles.leaderboardWinRateText, { color: isDark ? activeColors.brandRed : activeColors.brandNavy }]}>
                  {item.winRate.toFixed(0)}%
                </Text>
                <Text style={[styles.leaderboardStatsDetail, { color: activeColors.textMuted }]}>
                  {item.total}전 {item.wins}승 {item.draws}무 {item.losses}패
                </Text>
              </View>
            </View>
          ))}

          {stadiumStatsList.length > 5 && (
            <TouchableOpacity
              style={{
                paddingVertical: 12,
                alignItems: 'center',
                justifyContent: 'center',
                borderTopWidth: 1,
                borderTopColor: activeColors.borderColor,
                marginTop: 8,
              }}
              onPress={() => setStadiumModalVisible(true)}
            >
              <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? activeColors.brandRed : activeColors.brandNavy }}>
                전체 보기
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ))}
    </View>
  );

  const renderCompanionCard = () => {
    const best = companionStatsList[0];
    const worst = companionStatsList.length > 1 ? defeatTotem : null;
    return (
      <View key="companion" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
        <TouchableOpacity style={styles.sectionToggleHeader} onPress={() => toggleSection('companion')} activeOpacity={0.7}>
          <Text style={[styles.cardTitle, { color: ink, marginBottom: 0 }]}>직관 메이트</Text>
          <Ionicons name={expandedSections.companion ? 'chevron-up' : 'chevron-down'} size={18} color={activeColors.textMuted} />
        </TouchableOpacity>
        {expandedSections.companion && (companionStatsList.length === 0 ? (
          <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>메이트 기록이 없어요.</Text>
        ) : (
          <View style={styles.cardBody}>
            <View style={styles.mateHighlights}>
              <View style={[styles.mateTile, { backgroundColor: isDark ? '#222833' : activeColors.brandNavy }]}>
                <Text style={[styles.mateTileLabel, { color: '#C7D2E5' }]}>승리 메이트</Text>
                <Text style={[styles.mateTileName, { color: '#FFFFFF' }]} numberOfLines={1}>{best.name}</Text>
                <Text style={[styles.mateTileValue, { color: '#FFFFFF' }]}>{best.winRate.toFixed(0)}%</Text>
              </View>
              {worst && worst.name !== best.name && (
                <View style={[styles.mateTile, { backgroundColor: isDark ? 'rgba(240, 68, 56, 0.16)' : '#FEF3F2' }]}>
                  <Text style={[styles.mateTileLabel, { color: isDark ? '#FDA29B' : '#B42318' }]}>패배 메이트</Text>
                  <Text style={[styles.mateTileName, { color: isDark ? '#FDA29B' : '#B42318' }]} numberOfLines={1}>{worst.name}</Text>
                  <Text style={[styles.mateTileValue, { color: isDark ? '#FDA29B' : '#B42318' }]}>{worst.winRate.toFixed(0)}%</Text>
                </View>
              )}
            </View>
            {companionStatsList.slice(0, 5).map((item) => (
              <View key={item.name} style={styles.mateRow}>
                <View style={[styles.mateAvatar, { backgroundColor: activeColors.bgTag }]}>
                  <Text style={[styles.mateAvatarText, { color: ink }]}>{item.name.charAt(0)}</Text>
                </View>
                <View style={styles.mateInfo}>
                  <View style={styles.mateInfoTop}>
                    <Text style={[styles.mateName, { color: activeColors.textBody }]} numberOfLines={1}>{item.name}</Text>
                    <Text style={[styles.mateRecord, { color: activeColors.textMuted }]}>{item.total}전 {item.wins}승 · {item.winRate.toFixed(0)}%</Text>
                  </View>
                  <View style={[styles.mateBarTrack, { backgroundColor: activeColors.bgTag }]}>
                    <View style={[styles.mateBarFill, { width: `${item.winRate}%`, backgroundColor: winColor }]} />
                  </View>
                </View>
              </View>
            ))}
            {companionStatsList.length > 5 && (
              <TouchableOpacity style={styles.moreBtn} onPress={() => setCompanionModalVisible(true)}>
                <Text style={[styles.moreBtnText, { color: ink }]}>전체 보기</Text>
              </TouchableOpacity>
            )}
            {renderInsight(best.name === '혼관' ? `혼자 볼 때 승률 ${best.winRate.toFixed(0)}%` : `${withJosa(best.name)} 함께면 승률 ${best.winRate.toFixed(0)}%`)}
          </View>
        ))}
      </View>
    );
  };

  const renderWeatherCard = () => (
    <View key="weather" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <TouchableOpacity style={styles.sectionToggleHeader} onPress={() => toggleSection('weather')} activeOpacity={0.7}>
        <Text style={[styles.cardTitle, { color: ink, marginBottom: 0 }]}>날씨별 승률</Text>
        <Ionicons name={expandedSections.weather ? 'chevron-up' : 'chevron-down'} size={18} color={activeColors.textMuted} />
      </TouchableOpacity>
      {expandedSections.weather && (
        <View style={styles.cardBody}>
          <View style={styles.weatherGrid}>
            {weatherStatsList.map((w) => {
              const label = weatherLabel(w.name);
              const has = w.total > 0;
              return (
                <View key={w.name} style={[styles.weatherTile, { backgroundColor: activeColors.bgBody }, !has && { opacity: 0.45 }]}>
                  <View style={styles.weatherTop}>
                    <View style={styles.weatherNameRow}>
                      <Ionicons name={(WEATHER[label] || {}).icon || 'partly-sunny-outline'} size={16} color={ink} />
                      <Text style={[styles.weatherName, { color: activeColors.textBody }]}>{label}</Text>
                    </View>
                    <Text style={[styles.weatherGames, { color: activeColors.textMuted }]}>{w.total}경기</Text>
                  </View>
                  <Text style={[styles.weatherValue, { color: ink }]}>{has ? `${w.winRate.toFixed(0)}%` : '–'}</Text>
                </View>
              );
            })}
          </View>
          {bestWeather && renderInsight(`${(WEATHER[weatherLabel(bestWeather.name)] || {}).phrase || weatherLabel(bestWeather.name)} 승률이 가장 높아요 · ${bestWeather.winRate.toFixed(0)}%`)}
        </View>
      )}
    </View>
  );

  const renderRefereeCard = () => (
    <View key="referee" style={[styles.statsCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
      <TouchableOpacity style={styles.sectionToggleHeader} onPress={() => toggleSection('referee')} activeOpacity={0.7}>
        <Text style={[styles.cardTitle, { color: ink, marginBottom: 0 }]}>심판 판정</Text>
        <Ionicons name={expandedSections.referee ? 'chevron-up' : 'chevron-down'} size={18} color={activeColors.textMuted} />
      </TouchableOpacity>
      {expandedSections.referee && (() => {
        const refLogs = filteredLogs.filter((l) => l.refereeScore !== undefined);
        if (refLogs.length === 0) {
          return <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>심판 평가 기록이 없어요.</Text>;
        }
        const avgScore = Math.round(refLogs.reduce((acc, curr) => acc + curr.refereeScore, 0) / refLogs.length);
        const zones = [
          { label: '최악', color: '#EE3224', count: refLogs.filter((l) => l.refereeScore <= 20).length },
          { label: '답답', color: '#F79009', count: refLogs.filter((l) => l.refereeScore >= 21 && l.refereeScore <= 45).length },
          { label: '무난', color: '#98A2B3', count: refLogs.filter((l) => l.refereeScore >= 46 && l.refereeScore <= 65).length },
          { label: '만족', color: '#2E90FA', count: refLogs.filter((l) => l.refereeScore >= 66 && l.refereeScore <= 85).length },
          { label: '최고', color: '#12B76A', count: refLogs.filter((l) => l.refereeScore >= 86).length },
        ];
        const message = avgScore <= 20 ? '판정 불만이 컸어요'
          : avgScore <= 45 ? '답답한 판정이 많았어요'
          : avgScore <= 60 ? '무난한 판정이었어요'
          : avgScore <= 75 ? '비교적 깔끔한 판정이었어요'
          : avgScore <= 90 ? '판정 만족도가 높아요' : '최고의 판정이었어요';
        return (
          <View style={styles.cardBody}>
            <View style={styles.refScoreRow}>
              <Text style={[styles.refScoreLabel, { color: activeColors.textMuted }]}>평균 점수</Text>
              <Text style={[styles.refScore, { color: ink }]}>{avgScore}<Text style={[styles.refScoreMax, { color: activeColors.textMuted }]}> / 100</Text></Text>
            </View>
            <View style={[styles.refBar, { backgroundColor: activeColors.bgTag }]}>
              {zones.filter((z) => z.count > 0).map((z) => <View key={z.label} style={{ flex: z.count, backgroundColor: z.color }} />)}
            </View>
            <View style={styles.refZones}>
              {zones.map((z) => (
                <View key={z.label} style={styles.refZone}>
                  <View style={[styles.refDot, { backgroundColor: z.color }]} />
                  <Text style={[styles.refZoneText, { color: activeColors.textMuted }]}>{z.label} {z.count}</Text>
                </View>
              ))}
            </View>
            {renderInsight(message)}
          </View>
        );
      })()}
    </View>
  );

  const CARD_RENDERERS = {
    overall: renderOverallCard,
    form: renderFormCard,
    monthly: renderMonthlyCard,
    opponent: renderOpponentCard,
    stadium: renderStadiumCard,
    companion: renderCompanionCard,
    weather: renderWeatherCard,
    referee: renderRefereeCard,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>

        {/* 마이팀/전체 기록 필터 (마이팀 아닌 경기 기록이 있을 때만) + 통계 구성 진입점 */}
        <View style={styles.topBarRow}>
          {hasNeutralMatch && (
            <View style={[styles.filterToggle, { borderColor: activeColors.borderColor }]}>
              <TouchableOpacity
                style={[styles.filterToggleBtn, statsFilter === 'all' && [styles.filterToggleBtnActive, { backgroundColor: activeColors.bgCard }]]}
                onPress={() => setStatsFilterMode('all')}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterToggleBtnText, { color: statsFilter === 'all' ? segmentActiveColor : activeColors.textMuted }]}>
                  전체
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.filterToggleBtn, statsFilter === 'my' && [styles.filterToggleBtnActive, { backgroundColor: activeColors.bgCard }]]}
                onPress={() => setStatsFilterMode('my')}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterToggleBtnText, { color: statsFilter === 'my' ? segmentActiveColor : activeColors.textMuted }]}>
                  마이팀
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={[styles.configBar, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor, flex: 1 }]}
            onPress={() => setConfigVisible(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="options-outline" size={16} color={activeColors.textBody} />
            <Text style={[styles.configBarText, { color: activeColors.textBody }]}>통계 구성</Text>
          </TouchableOpacity>
        </View>

        {cardOrder
          .filter((key) => !hiddenCards.includes(key))
          .map((key) => (CARD_RENDERERS[key] ? CARD_RENDERERS[key]() : null))}

      </ScrollView>

      {/* 0. Stats Configuration Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={configVisible}
        onRequestClose={() => setConfigVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.configModalContent, { backgroundColor: activeColors.bgCard }]}>
            <View style={[styles.modalHeader, { borderBottomColor: activeColors.borderColor }]}>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>
                통계 구성
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기" onPress={() => setConfigVisible(false)} style={{ padding: 4 }}>
                <Ionicons name="close" size={24} color={activeColors.textBody} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.configHintText, { color: activeColors.textMuted }]}>
              ⋮ 손잡이를 드래그하거나 화살표로 순서를 바꾸고, 눈 아이콘으로 보이거나 숨길 카드를 골라보세요.
            </Text>
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }} scrollEnabled={dragKey === null}>
              {cardOrder.map((key) => (
                <Animated.View
                  key={key}
                  style={[
                    styles.configRow,
                    { borderBottomColor: activeColors.borderColor },
                    hiddenCards.includes(key) && { opacity: 0.4 },
                    dragKey === key && [
                      styles.configRowDragging,
                      { backgroundColor: activeColors.bgTag, transform: [{ translateY: dragY }] },
                    ],
                  ]}
                >
                  <View
                    style={styles.dragHandle}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    {...getDragResponder(key).panHandlers}
                  >
                    <MaterialIcons name="drag-indicator" size={20} color={activeColors.textMuted} />
                  </View>
                  <Text style={[styles.configRowLabel, { color: activeColors.textBody }]}>
                    {CARD_LABELS[key] || key}
                  </Text>
                  {renderConfigControls(key)}
                </Animated.View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 1. Opponent Team Detailed Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={opponentModalVisible}
        onRequestClose={() => setOpponentModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalContent, { backgroundColor: activeColors.bgCard, transform: [{ translateY: opponentTranslateY }] }]}>
            {/* Drag Handle */}
            <View style={{ width: '100%', height: 20, alignItems: 'center', justifyContent: 'center', marginTop: 6 }} {...opponentPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: activeColors.borderColor }]}>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>
                상대 구단별 전적 (전체)
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기"
                onPress={() => setOpponentModalVisible(false)}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={24} color={activeColors.textBody} />
              </TouchableOpacity>
            </View>

            {/* List */}
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {leaderboard.map((item, idx) => (
                <View key={item.name} style={[styles.leaderboardRow, { borderBottomColor: activeColors.borderColor, paddingVertical: 12 }]}>
                  {/* Rank & Emblem */}
                  <View style={styles.leaderboardLeft}>
                    <Text style={[styles.rankText, { color: activeColors.textMuted }]}>
                      {idx + 1}
                    </Text>
                    <TeamBadge teamName={item.name} size={20} />
                  </View>

                  {/* Team Name & Progress Bar */}
                  <View style={styles.leaderboardCenter}>
                    <Text style={[styles.leaderboardTeamName, { color: activeColors.textBody }]}>
                      {item.name}
                    </Text>
                    <View style={[styles.progressBarTrack, { backgroundColor: isDark ? '#2E2E35' : '#E0E0E0' }]}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${item.winRate}%`,
                            backgroundColor: isDark ? activeColors.brandRed : '#001C48',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Stats details */}
                  <View style={styles.leaderboardRight}>
                    <Text style={[styles.leaderboardWinRateText, { color: isDark ? activeColors.brandRed : activeColors.brandNavy }]}>
                      {item.winRate.toFixed(0)}%
                    </Text>
                    <Text style={[styles.leaderboardStatsDetail, { color: activeColors.textMuted }]}>
                      {item.total}전 {item.wins}승 {item.draws}무 {item.losses}패
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* 2. Companion Detailed Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={companionModalVisible}
        onRequestClose={() => setCompanionModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalContent, { backgroundColor: activeColors.bgCard, transform: [{ translateY: companionTranslateY }] }]}>
            {/* Drag Handle */}
            <View style={{ width: '100%', height: 20, alignItems: 'center', justifyContent: 'center', marginTop: 6 }} {...companionPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: activeColors.borderColor }]}>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>
                직관 메이트 상성 (전체)
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기"
                onPress={() => setCompanionModalVisible(false)}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={24} color={activeColors.textBody} />
              </TouchableOpacity>
            </View>

            {/* List */}
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {companionStatsList.map((item) => (
                <View key={item.name} style={[styles.leaderboardRow, { borderBottomColor: activeColors.borderColor, paddingVertical: 12 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '800', color: activeColors.textBody }}>{item.name}</Text>
                    <Text style={{ fontSize: 11, color: activeColors.textMuted }}>{item.total}전 {item.wins}승 {item.draws}무 {item.losses}패</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: isDark ? activeColors.brandRed : activeColors.brandNavy }}>
                    승률 {item.winRate.toFixed(0)}%
                  </Text>
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* 3. Stadium Detailed Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={stadiumModalVisible}
        onRequestClose={() => setStadiumModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalContent, { backgroundColor: activeColors.bgCard, transform: [{ translateY: stadiumTranslateY }] }]}>
            {/* Drag Handle */}
            <View style={{ width: '100%', height: 20, alignItems: 'center', justifyContent: 'center', marginTop: 6 }} {...stadiumPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: activeColors.borderColor }]}>
              <Text style={[styles.modalTitle, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>
                경기장별 승률 (전체)
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기"
                onPress={() => setStadiumModalVisible(false)}
                style={{ padding: 4 }}
              >
                <Ionicons name="close" size={24} color={activeColors.textBody} />
              </TouchableOpacity>
            </View>

            {/* List */}
            <ScrollView contentContainerStyle={{ padding: 16 }}>
              {stadiumStatsList.map((item, idx) => (
                <View key={item.name} style={[styles.leaderboardRow, { borderBottomColor: activeColors.borderColor, paddingVertical: 12 }]}>
                  <View style={styles.leaderboardLeft}>
                    <Text style={[styles.rankText, { color: activeColors.textMuted }]}>
                      {idx + 1}
                    </Text>
                    <Ionicons name="location" size={18} color={isDark ? activeColors.brandRed : activeColors.brandNavy} />
                  </View>

                  <View style={styles.leaderboardCenter}>
                    <Text style={[styles.leaderboardTeamName, { color: activeColors.textBody }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View style={[styles.progressBarTrack, { backgroundColor: isDark ? '#2E2E35' : '#E0E0E0' }]}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${item.winRate}%`,
                            backgroundColor: isDark ? activeColors.brandRed : '#001C48',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.leaderboardRight}>
                    <Text style={[styles.leaderboardWinRateText, { color: isDark ? activeColors.brandRed : activeColors.brandNavy }]}>
                      {item.winRate.toFixed(0)}%
                    </Text>
                    <Text style={[styles.leaderboardStatsDetail, { color: activeColors.textMuted }]}>
                      {item.total}전 {item.wins}승 {item.draws}무 {item.losses}패
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const redesign = {
  scrollContainer: { padding: 16, paddingBottom: 40 },
  statsCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0, padding: 18, marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '900' },
  configBar: { borderRadius: 14 },
  filterToggle: { borderRadius: 999 },
  filterToggleBtn: { borderRadius: 999 },
  leaderboardRow: { borderRadius: 14 },
  progressBarTrack: { borderRadius: 999 },
  progressBarFill: { borderRadius: 999 },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalHeaderDrag: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD' },
  donutArea: { flexDirection: 'row', alignItems: 'center', gap: 20, paddingVertical: 12 },
  ringTextCol: { flex: 1, gap: 4 },
  ringTitle: { fontSize: 20, fontWeight: '900' },
  winRateLabel: { fontSize: 13, fontWeight: '700' },
  tileRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  summaryCol: { flex: 1, gap: 6 },
  summaryEyebrow: { fontSize: 12, fontWeight: '600' },
  summaryBig: { fontSize: 22, fontWeight: '900' },
  summarySub: { fontSize: 12, fontWeight: '700' },
  wdlBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 },
  miniGrid: { flexDirection: 'row', gap: 8, marginTop: 16 },
  miniCell: { flex: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  miniLabel: { fontSize: 11, fontWeight: '600' },
  miniValue: { fontSize: 17, fontWeight: '900' },
  miniSub: { fontSize: 10, fontWeight: '600' },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  cardHeaderSub: { fontSize: 12, fontWeight: '600' },
  cardBody: { marginTop: 14, gap: 12 },
  // Ten results always fit one line: chips share the width, capped at 30px.
  formRow: { flexDirection: 'row', flexWrap: 'nowrap', gap: 4, justifyContent: 'flex-start' },
  formCircle: { flex: 1, maxWidth: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  formCircleText: { fontSize: 12, fontWeight: '800' },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  insightText: { flex: 1, fontSize: 13, fontWeight: '700' },
  mateHighlights: { flexDirection: 'row', gap: 8 },
  mateTile: { flex: 1, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 2 },
  mateTileLabel: { fontSize: 11, fontWeight: '700' },
  mateTileName: { fontSize: 15, fontWeight: '800' },
  mateTileValue: { fontSize: 20, fontWeight: '900' },
  mateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mateAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  mateAvatarText: { fontSize: 13, fontWeight: '800' },
  mateInfo: { flex: 1, gap: 6 },
  mateInfoTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  mateName: { flexShrink: 1, fontSize: 13, fontWeight: '800' },
  mateRecord: { fontSize: 12, fontWeight: '600' },
  mateBarTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  mateBarFill: { height: 6, borderRadius: 3 },
  moreBtn: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  moreBtnText: { fontSize: 13, fontWeight: '800' },
  weatherGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  weatherTile: { width: '48.5%', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 6 },
  weatherTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  weatherNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weatherName: { fontSize: 13, fontWeight: '700' },
  weatherGames: { fontSize: 11, fontWeight: '600' },
  weatherValue: { fontSize: 24, fontWeight: '900' },
  refScoreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  refScoreLabel: { fontSize: 13, fontWeight: '600' },
  refScore: { fontSize: 22, fontWeight: '900' },
  refScoreMax: { fontSize: 12, fontWeight: '600' },
  refBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  refZones: { flexDirection: 'row', justifyContent: 'space-between' },
  refZone: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  refDot: { width: 7, height: 7, borderRadius: 4 },
  refZoneText: { fontSize: 11, fontWeight: '600' },
};

const baseStyles = {
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  topBarRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  configBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 10,
  },
  filterToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 10,
    padding: 3,
  },
  filterToggleBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  filterToggleBtnActive: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  filterToggleBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  configBarText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  configModalContent: {
    ...webContentWidth,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
    width: '100%',
  },
  configHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    paddingHorizontal: 16,
    paddingBottom: 10,
    lineHeight: 16,
  },
  configRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: CONFIG_ROW_HEIGHT,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  configRowDragging: {
    borderBottomWidth: 0,
    borderRadius: 8,
    zIndex: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
  },
  dragHandle: {
    paddingRight: 10,
    paddingVertical: 10,
  },
  configRowLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  reorderControls: {
    flexDirection: 'row',
    gap: 10,
  },
  moveBtn: {
    padding: 3,
  },
  statsCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '900',
    marginBottom: 15,
  },
  sectionToggleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  donutArea: {
    alignItems: 'center',
    marginVertical: 10,
  },
  outerCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCircle: {
    width: 116,
    height: 116,
    borderRadius: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  winRatePercentText: {
    fontSize: 22,
    fontWeight: '900',
  },
  winRateLabel: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  statsSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 20,
    borderTopWidth: 1,
    paddingTop: 15,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryVal: {
    fontSize: 11,
    fontWeight: '800',
  },
  verticalDivider: {
    width: 1,
    height: 24,
  },
  emptyText: {
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    paddingVertical: 20,
  },
  formRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  formCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCircleText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '900',
  },
  bgWin: {
    backgroundColor: '#10B981',
  },
  bgDraw: {
    backgroundColor: '#64748B',
  },
  bgLose: {
    backgroundColor: '#EE3224',
  },
  chartWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 10,
    width: '100%',
  },
  yAxisContainer: {
    height: 120,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginRight: 10,
    paddingBottom: 2,
    width: 20,
  },
  yAxisTickText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  chartBarsArea: {
    flex: 1,
    height: 140,
    position: 'relative',
  },
  chartGridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    height: 20,
  },
  chartBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    width: '100%',
    height: 140,
  },
  barCol: {
    alignItems: 'center',
    flex: 1,
    position: 'relative',
  },
  barTrackWrap: {
    position: 'relative',
  },
  barValueText: {
    position: 'absolute',
    alignSelf: 'center',
    fontSize: 8.5,
    fontWeight: '900',
  },
  barTrack: {
    height: 120,
    width: 10,
    borderRadius: 5,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 5,
  },
  monthLabelText: {
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: 6,
  },
  leaderboardList: {
    marginTop: 4,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  leaderboardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 44,
    gap: 8,
  },
  rankText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  leaderboardCenter: {
    flex: 1,
    paddingRight: 12,
  },
  leaderboardTeamName: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 4,
  },
  progressBarTrack: {
    height: 8,
    borderRadius: 4,
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  leaderboardRight: {
    alignItems: 'flex-end',
    width: 70,
  },
  leaderboardWinRateText: {
    fontSize: 13,
    fontWeight: '900',
  },
  leaderboardStatsDetail: {
    fontSize: 9.5,
    fontWeight: '600',
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    ...webContentWidth,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    width: '100%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
  },
  modalHeaderDrag: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CCCCCC',
    alignSelf: 'center',
    marginTop: 8,
  },
};

const styles = StyleSheet.create(restyle(baseStyles, redesign));
