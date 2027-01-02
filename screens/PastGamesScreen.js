import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import TeamBadge from '../components/TeamBadge';
import SeasonChips from '../components/ui/SeasonChips';
import { Colors } from '../constants/Colors';
import { Radius, statusColors } from '../constants/theme';
import { seasonOf, seasonsIn } from '../constants/TeamData';
import useBack from '../hooks/useBack';
import useDragSelect from '../hooks/useDragSelect';
import { calculateOutcome } from '../utils/achievements';
import { showAlert } from '../utils/appAlert';
import { getTodayString } from '../utils/date';
import { photoAccess, photoCounts } from '../utils/dayPhotos';
import { attendedLog, findLogForMatch, finishedGames } from '../utils/recentMatches';

const PLACES = [['all', '전체'], ['home', '홈'], ['away', '원정']];
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const Game = memo(function Game({ item, team, theme, on, written, photos, first, last, onToggle, onHold, onPlace }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const done = statusColors(isDark).done;
  const lost = statusColors(isDark).todo;
  const isHome = item.home.trim() === team;
  const opponent = isHome ? item.away : item.home;
  const outcome = calculateOutcome(attendedLog(item, ''), team);
  const where = isHome ? '홈' : '원정';
  return (
    <TouchableOpacity
      onPress={() => onToggle(item.id)}
      onLongPress={(event) => onHold(item.id, event)}
      delayLongPress={260}
      onLayout={(event) => onPlace(item.id, event.nativeEvent.layout.y)}
      disabled={written}
      activeOpacity={0.7}
      style={[styles.game, { backgroundColor: on ? done.bg : colors.bgCard, borderColor: colors.borderColor },
        first && styles.first, last && styles.last]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on || written, disabled: written }}
      accessibilityLabel={`${item.date} ${opponent} ${where} ${item.homeScore} 대 ${item.awayScore} ${outcome}${written ? ', 기록 완료' : ''}`}
    >
      <View style={styles.date}>
        <Text style={[styles.day, { color: ink }]}>{Number(item.date.slice(8))}</Text>
        <Text style={[styles.small, { color: colors.textMuted }]}>{WEEKDAYS[new Date(`${item.date}T00:00:00Z`).getUTCDay()]}</Text>
      </View>
      <TeamBadge teamName={opponent} size={28} />
      <View style={styles.names}>
        <Text style={[styles.opponent, { color: colors.textBody }]} numberOfLines={1}>{opponent}</Text>
        <View style={styles.facts}>
          <Text style={[styles.small, { color: colors.textMuted }]}>{where}</Text>
          {photos > 0 && (
            <View style={styles.photos}>
              <Ionicons name="camera-outline" size={14} color={ink} />
              <Text style={[styles.small, { color: ink }]}>{photos}</Text>
            </View>
          )}
        </View>
      </View>
      <View style={styles.result}>
        <Text style={[styles.score, { color: ink }]}>{item.homeScore} : {item.awayScore}</Text>
        <Text style={[styles.small, styles.outcome, { color: outcome === '승' ? done.fg : outcome === '패' ? lost.fg : colors.textMuted }]}>{outcome}</Text>
      </View>
      {written ? (
        <Text style={[styles.small, styles.written, { color: done.fg }]}>기록 완료</Text>
      ) : (
        <View style={[styles.check, { borderColor: on ? done.fg : colors.textMuted, backgroundColor: on ? done.fg : 'transparent' }]}>
          {on && <Ionicons name="checkmark" size={17} color={isDark ? '#0E1116' : '#FFFFFF'} />}
        </View>
      )}
    </TouchableOpacity>
  );
});

// Every finished game of the fan's team in a season. They tap the ones they went
// to, or hold one and slide over the rest, and all of them become diaries at once.
export default function PastGamesScreen({ theme = 'light', schedule, logs, myTeam, season: firstSeason, onSave, onClose }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const onInk = isDark ? '#0E1116' : '#FFFFFF';
  const team = (myTeam || '').trim();

  const games = useMemo(() => finishedGames(schedule, team, getTodayString()), [schedule, team]);
  const seasons = useMemo(() => seasonsIn(games), [games]);
  const [season, setSeason] = useState(firstSeason || seasons[0]);
  const [access, setAccess] = useState('none');
  const [show, setShow] = useState('all'); // a PLACES key, or 'photos'
  const withPhotos = show === 'photos' && access === 'all';
  const [picked, setPicked] = useState(() => new Set()); // match ids, over every season
  const [counts, setCounts] = useState({});
  const [counting, setCounting] = useState(false);

  useBack(true, onClose);
  useEffect(() => { void photoAccess().then(setAccess); }, []);

  const inSeason = useMemo(() => games.filter((m) => seasonOf(m.date) === season), [games, season]);

  // Once the photos may be read, each game shows how many were taken that day.
  useEffect(() => {
    if (access !== 'all') return undefined;
    let left = false;
    setCounting(true);
    void photoCounts(inSeason.map((m) => m.date)).then((found) => {
      if (left) return;
      setCounting(false);
      if (found) setCounts(found);
      else {
        setAccess('none');
        setShow('all');
      }
    });
    return () => { left = true; };
  }, [access, inSeason]);

  const showPhotoDays = async () => {
    if (access === 'ask') {
      if (!(await photoCounts([]))) {
        setAccess('none');
        showAlert('사진을 볼 수 없어요', '휴대폰 설정에서 사진 접근을 허용해 주세요.');
        return;
      }
      setAccess('all');
    }
    setShow('photos');
  };

  const sections = useMemo(() => {
    const months = new Map();
    inSeason
      .filter((m) => (withPhotos ? counts[m.date] > 0
        : show === 'all' || (m.home.trim() === team) === (show === 'home')))
      .forEach((m) => {
        const month = Number(m.date.slice(5, 7));
        if (!months.has(month)) months.set(month, []);
        months.get(month).push(m);
      });
    return [...months].map(([month, data]) => ({ month, data }));
  }, [inSeason, show, team, withPhotos, counts]);

  const toggle = useCallback((id) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  }), []);

  // Where every row is, for picking by sliding: a month's place in the list, and
  // a game's place in its month.
  const places = useRef({ months: {}, games: {} }).current;
  const place = useCallback((id, y) => { places.games[id] = y; }, [places]);
  const drag = useDragSelect({
    picked,
    onPick: setPicked,
    getRows: () => sections.flatMap(({ month, data }) => data
      .filter((m) => !findLogForMatch(logs, m))
      .map((m) => ({ id: m.id, top: (places.months[month] || 0) + (places.games[m.id] || 0) }))),
  });

  // A second quick tap would write every game twice.
  const saved = useRef(false);
  const save = () => {
    if (saved.current) return;
    saved.current = true;
    onSave(games.filter((m) => picked.has(m.id)));
  };

  const chip = (key, label, on, onPress) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={[styles.chip, { backgroundColor: on ? ink : colors.bgCard, borderColor: on ? ink : colors.borderColor }]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.chipText, { color: on ? onInk : colors.textBody }]}>{label}</Text>
    </TouchableOpacity>
  );

  const total = picked.size;
  return (
    <View style={[styles.screen, { backgroundColor: colors.bgBody }]}>
      <View style={[styles.header, { backgroundColor: colors.bgApp, borderBottomColor: colors.borderColor }]}>
        <TouchableOpacity onPress={onClose} style={styles.back} accessibilityRole="button" accessibilityLabel="뒤로">
          <Ionicons name="chevron-back" size={24} color={ink} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: ink }]} accessibilityRole="header">지난 직관 기록</Text>
      </View>
      <View style={styles.filters}>
        {seasons.length > 1 && <SeasonChips theme={theme} seasons={seasons} value={season} onChange={setSeason} withAll={false} />}
        <View style={styles.chips}>
          {PLACES.map(([key, label]) => chip(key, label, show === key, () => setShow(key)))}
          {access !== 'none' && chip('photos', '사진 있는 날', withPhotos, showPhotoDays)}
          {counting && withPhotos && <ActivityIndicator size="small" color={ink} />}
        </View>
      </View>
      <View {...drag.area} style={styles.list}>
        <ScrollView key={season} {...drag.list} contentContainerStyle={styles.content}>
          {sections.map(({ month, data }) => (
            <View key={month} onLayout={(event) => { places.months[month] = event.nativeEvent.layout.y; }}>
              <Text style={[styles.month, { color: ink }]}>{month}월</Text>
              {data.map((m, i) => (
                <Game
                  key={m.id}
                  item={m}
                  team={team}
                  theme={theme}
                  on={picked.has(m.id)}
                  written={!!findLogForMatch(logs, m)}
                  photos={counts[m.date]}
                  first={i === 0}
                  last={i === data.length - 1}
                  onToggle={toggle}
                  onHold={drag.begin}
                  onPlace={place}
                />
              ))}
            </View>
          ))}
          {sections.length === 0 && !counting && (
            <Text style={[styles.empty, { color: colors.textMuted }]}>{withPhotos ? '경기 날 찍은 사진이 없어요' : '경기가 없어요'}</Text>
          )}
        </ScrollView>
      </View>
      <View style={[styles.footer, { backgroundColor: colors.bgApp, borderTopColor: colors.borderColor }]}>
        <TouchableOpacity
          onPress={save}
          disabled={total === 0}
          activeOpacity={0.8}
          style={[styles.save, { backgroundColor: total ? ink : colors.bgTag }]}
          accessibilityRole="button"
          accessibilityState={{ disabled: total === 0 }}
        >
          <Text style={[styles.saveText, { color: total ? onInk : colors.textMuted }]}>{total ? `${total}경기 기록하기` : '다녀온 경기를 골라 주세요'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { height: 56, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, paddingHorizontal: 6 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, lineHeight: 25, fontWeight: '800' },
  filters: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, gap: 12 },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '700' },
  list: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  month: { fontSize: 15, lineHeight: 21, fontWeight: '800', paddingHorizontal: 4, paddingTop: 16, paddingBottom: 8 },
  game: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 13, paddingVertical: 9, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1 },
  first: { borderTopWidth: 1, borderTopLeftRadius: Radius.md, borderTopRightRadius: Radius.md },
  last: { borderBottomLeftRadius: Radius.md, borderBottomRightRadius: Radius.md },
  date: { width: 26, alignItems: 'center' },
  day: { fontSize: 16, lineHeight: 21, fontWeight: '800' },
  small: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
  names: { flex: 1, minWidth: 0 },
  opponent: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  photos: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  result: { alignItems: 'center' },
  score: { fontSize: 15, lineHeight: 21, fontWeight: '800' },
  outcome: { fontWeight: '800' },
  written: { fontWeight: '800' },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  empty: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 80 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  save: { minHeight: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 16, fontWeight: '800' },
});
