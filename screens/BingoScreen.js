import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Animated, Text, View, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Colors } from '../constants/Colors';
import { storage } from '../utils/storage';
import { showAlert } from '../utils/appAlert';
import { bingoBoardCount, completedBingoBoards, getBingoGrid, getStampedStadiumKeys, countCompletedBingoLines } from '../constants/stadiumBingo';
import Ionicons from '@expo/vector-icons/Ionicons';
import StampMark from '../components/ui/StampMark';
import GrowBar from '../components/ui/GrowBar';
import ScreenHeader from '../components/ui/ScreenHeader';
import { useReduceMotion } from '../utils/motion';

// Stadiums whose stamp has been shown landing, per account on this phone. Only
// the animation depends on it; the boards themselves come from the diary.
const stampedKey = (userId) => `kleague_bingo_stamped:${userId}`;
// Older versions kept the boards on the phone, shared by every account.
const OLD_KEYS = ['kleague_bingo_history', 'kleague_bingo_round_k1', 'kleague_bingo_round_k2', 'kleague_bingo_stamped'];
const DIVISION_LABELS = { k1: 'K리그1', k2: 'K리그2' };

// One stadium. `stamp`: 'none', 'landing' (drops now, once per stadium) or 'done'.
function BingoCell({ stadium, stamp, size, theme, delay, onLand }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const reduce = useReduceMotion();
  const hit = useRef(new Animated.Value(0)).current;
  const landing = stamp === 'landing';
  const done = stamp === 'done';
  const stampSize = Math.round(size * 0.5);

  const land = () => {
    onLand();
    if (reduce) return;
    // The cell gives way under the stamp, then springs back.
    Animated.sequence([
      Animated.timing(hit, { toValue: 1, duration: 60, useNativeDriver: true }),
      Animated.spring(hit, { toValue: 0, damping: 7, stiffness: 260, useNativeDriver: true }),
    ]).start();
  };

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${stadium.label}, ${stadium.teamName}, ${stamp === 'none' ? '아직 안 가 본 구장' : '다녀온 구장'}`}
      style={[
        styles.bingoCell,
        { width: size, height: size, borderColor: colors.borderColor, backgroundColor: colors.bgCard },
        done && { backgroundColor: isDark ? 'rgba(238, 50, 36, 0.14)' : '#FEF3F2', borderColor: isDark ? 'rgba(238, 50, 36, 0.4)' : '#FECDCA' },
        // The falling stamp is larger than its cell: keep it over the neighbours.
        landing && { zIndex: 1 },
        { transform: [{ scale: hit.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.06, 1, 0.92] }) }] },
      ]}
    >
      <Text style={[styles.bingoCellLabel, { color: colors.textBody }]} numberOfLines={1}>{stadium.label}</Text>
      <Text style={[styles.bingoCellTeam, { color: colors.textMuted }]} numberOfLines={1}>{stadium.teamName}</Text>
      {!done && <View style={[styles.stampSpot, { width: stampSize, height: stampSize, borderColor: colors.borderColor }]} />}
      {stamp !== 'none' && (
        <StampMark size={stampSize} color={isDark ? '#F97066' : '#D92D20'} slam={landing} delay={delay} onLand={land} style={styles.stamp} />
      )}
    </Animated.View>
  );
}

export default function BingoScreen({ theme = 'light', userId, logs = [], myTeam, onBack }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const [division, setDivision] = useState('k1');
  const [historyVisible, setHistoryVisible] = useState(false);
  const [seen, setSeen] = useState(null); // null until it has been read
  const [rounds, setRounds] = useState(null); // the board on screen, per division
  const landedNow = useRef(false);

  const completed = useMemo(() => ({
    k1: completedBingoBoards(logs, 'k1', myTeam),
    k2: completedBingoBoards(logs, 'k2', myTeam),
  }), [logs, myTeam]);

  useEffect(() => {
    let cancelled = false;
    OLD_KEYS.forEach((key) => storage.removeItem(key).catch(() => {}));
    storage.getItem(stampedKey(userId), null).catch(() => null).then((saved) => {
      if (cancelled) return;
      // On a new phone the full boards are already history; only the stamps on
      // the current board land again.
      setSeen(Array.isArray(saved) ? saved : [...completed.k1, ...completed.k2].flatMap((board) => board.keys));
    });
    return () => { cancelled = true; };
  }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps -- read once per account

  // The first board that is not full yet, or the last one. A board counts as
  // full here only after its stamps have landed.
  const boardOf = (key) => {
    const full = completed[key].filter((board) => board.keys.every((k) => seen?.includes(k))).length;
    return Math.min(full, bingoBoardCount(key, myTeam) - 1);
  };
  const targetK1 = boardOf('k1');
  const targetK2 = boardOf('k2');
  const round = rounds ? Math.min(rounds[division], bingoBoardCount(division, myTeam) - 1) : 0;
  const grid = getBingoGrid(division, myTeam, round);
  const visitedKeys = getStampedStadiumKeys(logs, grid);
  // A stadium's first stamp lands in front of the fan, one after another; the
  // counts follow the stamps that are already on the board.
  const stampedKeys = new Set([...visitedKeys].filter((key) => seen?.includes(key)));
  const landing = seen && rounds ? grid.find((s) => visitedKeys.has(s.key) && !seen.includes(s.key))?.key : null;
  const onLand = (key) => {
    landedNow.current = true;
    const next = [...seen, key];
    setSeen(next);
    storage.setItem(stampedKey(userId), next);
  };
  const lineCount = countCompletedBingoLines(stampedKeys, grid);
  // Pixel cell size: a % width with aspectRatio inside a wrapping row
  // miscomputes the grid height on Android and leaves a large gap below it.
  const { width: windowWidth } = useWindowDimensions();
  const columns = 3;
  const cellSize = Math.floor((Math.min(windowWidth, 480) - 32 - (columns - 1) * 8) / columns);

  // A full board stays on screen for a moment after its last stamp, then the
  // next one comes up. The last board stays, full.
  const isRead = seen !== null;
  useEffect(() => {
    if (!isRead) return undefined;
    const timer = setTimeout(() => {
      landedNow.current = false;
      setRounds({ k1: targetK1, k2: targetK2 });
    }, landedNow.current ? 1500 : 0);
    return () => clearTimeout(timer);
  }, [isRead, targetK1, targetK2]);

  const divisionHistory = [...completed[division]].reverse();

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader theme={theme} title="원정 구장 도장깨기" onBack={onBack} />

      <ScrollView contentContainerStyle={styles.scrollContainer}>

        <View style={styles.chipRow}>
          {['k1', 'k2'].map((key) => {
            const on = division === key;
            return (
              <TouchableOpacity
                key={key}
                onPress={() => setDivision(key)}
                style={[styles.chip, on
                  ? { backgroundColor: isDark ? activeColors.brandRed : activeColors.brandNavy, borderColor: isDark ? activeColors.brandRed : activeColors.brandNavy }
                  : { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.chipText, { color: on ? '#ffffff' : activeColors.textBody }]}>{key === 'k1' ? 'K리그1' : 'K리그2'}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.summaryCard, { backgroundColor: isDark ? '#222833' : activeColors.brandNavy }]}>
          <View style={styles.summaryTop}>
            <View style={styles.summaryLines}>
              <Text style={styles.summaryBig}>{lineCount}</Text>
              <Text style={styles.summaryUnit}>빙고</Text>
            </View>
            <View style={styles.summaryRight}>
              <Text style={styles.summaryStamp}>{stampedKeys.size} / {grid.length}</Text>
              {round > 0 && <Text style={styles.summaryStampLabel}>{round + 1}번째 판</Text>}
            </View>
          </View>
          <GrowBar ratio={grid.length > 0 ? stampedKeys.size / grid.length : 0} color="#F5B301" track="rgba(255,255,255,0.14)" height={8} />
        </View>

        <View style={styles.bingoGrid}>
          {grid.map((s) => (
            <BingoCell
              key={s.key}
              stadium={s}
              stamp={stampedKeys.has(s.key) ? 'done' : s.key === landing ? 'landing' : 'none'}
              size={cellSize}
              theme={theme}
              delay={landedNow.current ? 380 : 600}
              onLand={() => onLand(s.key)}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.historyToggle, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]}
          onPress={() => setHistoryVisible(!historyVisible)}
          activeOpacity={0.7}
        >
          <Ionicons name="trophy-outline" size={16} color={activeColors.textBody} />
          <Text style={[styles.historyToggleText, { color: activeColors.textBody }]}>
            완성한 빙고판 {divisionHistory.length}
          </Text>
          <Ionicons name={historyVisible ? 'chevron-up' : 'chevron-down'} size={16} color={activeColors.textMuted} />
        </TouchableOpacity>

        {historyVisible && (
          divisionHistory.length === 0 ? (
            <Text style={[styles.historyEmptyText, { color: activeColors.textMuted }]}>
              아직 없어요
            </Text>
          ) : (
            divisionHistory.map((h) => (
              <TouchableOpacity
                key={h.round}
                style={[styles.historyRow, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]}
                onPress={() => showAlert(`${DIVISION_LABELS[division]} 빙고판`, h.teams.join(', '))}
                activeOpacity={0.7}
              >
                <Ionicons name="checkmark-circle" size={16} color="#12B76A" />
                <Text style={[styles.historyRowText, { color: activeColors.textBody }]}>
                  {h.completedAt}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={activeColors.textMuted} />
              </TouchableOpacity>
            ))
          )
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  bingoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    columnGap: 8,
    rowGap: 8,
  },
  bingoCell: {
    borderWidth: 1,
    borderRadius: 16,
    paddingTop: 10,
    paddingHorizontal: 11,
    gap: 1,
  },
  stamp: { right: 6, bottom: 5 },
  stampSpot: { position: 'absolute', right: 6, bottom: 5, borderRadius: 999, borderWidth: 1.5, borderStyle: 'dashed' },
  bingoCellLabel: {
    fontSize: 15,
    fontWeight: '900',
  },
  bingoCellTeam: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 16,
    minHeight: 52,
  },
  historyToggleText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
  },
  historyEmptyText: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginTop: 8,
  },
  historyRowText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
  },
  chipRow: { flexDirection: 'row', gap: 6, marginBottom: 14 },
  chip: { height: 34, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '700' },
  summaryCard: { borderRadius: 20, padding: 18, gap: 12, marginBottom: 16 },
  summaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  summaryLines: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  summaryBig: { color: '#FFFFFF', fontSize: 40, fontWeight: '900', lineHeight: 44 },
  summaryUnit: { color: '#C7D2E5', fontSize: 15, fontWeight: '800' },
  summaryRight: { alignItems: 'flex-end' },
  summaryStamp: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  summaryStampLabel: { color: '#C7D2E5', fontSize: 11, fontWeight: '600' },
});

