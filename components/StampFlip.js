import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import Modal from './ui/AppModal';
import PressableScale from './ui/PressableScale';
import StampMark from './ui/StampMark';
import StampTicket, { stampStyle, ticketStyle } from './StampTicket';
import TeamBadge from './TeamBadge';
import { Colors } from '../constants/Colors';
import { Gold, Popup, Radius } from '../constants/theme';
import { seasonOf } from '../constants/TeamData';
import { calculateOutcome } from '../utils/achievements';
import { haptic, useReduceMotion } from '../utils/motion';
import { flipPlan } from '../utils/stampFlip';

const FLY = 240; // how long a ticket takes to leave
const run = (value, toValue, duration, easing = Easing.out(Easing.cubic)) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });

// One ticket of the pile. Everything follows the one native clock, so the rhythm
// holds while the app is busy saving.
const Ticket = memo(function Ticket({ log, theme, clock, plan, index, width }) {
  const { start, land, leave, length } = plan.turns[index];
  const last = index === plan.turns.length - 1;
  const at = (inputRange, outputRange) => clock.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  // It waits two places down the pile, then one, then comes to the top.
  const two = index > 1 ? plan.turns[index - 2].leave : -2;
  const one = index > 0 ? plan.turns[index - 1].leave : -1;
  const top = Math.max(one + 1, index > 0 ? start : 0);
  const fall = Math.min(170, length * 0.42);
  const dip = length * 0.1;
  const leaving = [leave, leave + FLY];
  return (
    <Animated.View
      style={[ticketStyle, styles.ticket, { backgroundColor: Colors[theme].bgCard, zIndex: plan.turns.length - index }, {
        opacity: last ? at([two, one], [0, 1]) : at([two, one, leave + FLY * 0.5, leave + FLY], [0, 1, 1, 0]),
        transform: [
          { translateX: last ? 0 : at(leaving, [0, -width]) },
          { translateY: Animated.add(at([two, one, top], [26, 14, 0]), last ? 0 : at(leaving, [0, -46])) },
          { rotate: last ? '0deg' : at(leaving, ['0deg', '-16deg']) },
          { scale: at([two, one, top, land, land + dip, land + dip * 3], [0.88, 0.94, 1, 1, 0.94, 1]) },
        ],
      }]}
    >
      <StampTicket log={log} theme={theme} />
      <StampMark
        size={96}
        style={stampStyle}
        progress={at([land - fall, land - fall * 0.5, land - fall * 0.2, land], [0, 0.125, 0.512, 1])}
      />
    </Animated.View>
  );
});

// Games registered at once: the save stamp of a single diary for each of them,
// flipping faster and faster, then one ticket for all of them with the question
// about details. A tap goes straight to that ticket.
export default function StampFlip({ theme = 'light', logs, team, points, onDetails, onClose }) {
  const reduce = useReduceMotion();
  const screen = useWindowDimensions();
  const plan = useMemo(() => flipPlan(logs.length), [logs.length]);
  const [done, setDone] = useState(false);
  const clock = useRef(new Animated.Value(0)).current;
  const dim = useRef(new Animated.Value(0)).current;
  const pile = useRef(new Animated.Value(0)).current;
  const list = useRef(new Animated.Value(0)).current;
  const leaving = useRef(false);

  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;

  useEffect(() => {
    run(dim, 1, 220).start();
    if (reduce) { setDone(true); return undefined; }
    let landed = 0;
    const id = clock.addListener(({ value }) => {
      const before = landed;
      while (landed < plan.turns.length && value >= plan.turns[landed].land) landed += 1;
      if (landed === before) return;
      if (landed === plan.turns.length) haptic.success();
      else haptic.hit();
    });
    run(pile, 1, 260).start();
    const ticking = run(clock, plan.end, plan.end, Easing.linear);
    ticking.start(({ finished }) => { if (finished) setDone(true); });
    return () => { ticking.stop(); clock.removeListener(id); };
  }, [clock, dim, pile, plan, reduce]);

  useEffect(() => {
    if (!done) return;
    Animated.spring(list, { toValue: 1, damping: 20, stiffness: 240, mass: 0.9, useNativeDriver: true }).start();
  }, [done, list]);

  const leave = (then) => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.parallel([run(dim, 0, 160), run(list, 0, 140)]).start(() => then());
  };

  const rivalOf = (log) => (log.homeTeam === team ? log.awayTeam : log.homeTeam);
  const seasons = [...new Set(logs.map((log) => seasonOf(log.date)))].sort();
  const months = [...new Set(logs.map((log) => log.date.slice(0, 7)))].sort();
  const results = ['승', '무', '패']
    .map((name) => [name, logs.filter((log) => calculateOutcome(log, team) === name).length])
    .filter(([, n]) => n > 0)
    .map(([name, n]) => `${n}${name}`)
    .join(' ');
  const paper = { backgroundColor: colors.bgCard };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => (done ? leave(onClose) : setDone(true))}>
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 14, 36, 0.8)', opacity: dim }]} />
        {done ? (
          <Animated.View
            accessibilityViewIsModal
            style={[styles.card, { maxHeight: screen.height * 0.8, opacity: list.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }) }, {
              transform: [{ scale: list.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }],
            }]}
          >
            <View style={[styles.upper, paper]} accessible accessibilityRole="header" accessibilityLabel={`${seasons.join(', ')} 시즌 ${logs.length}경기 등록 완료, ${results}`}>
              <Text style={[styles.season, { color: colors.textMuted }]}>{seasons.join('·')} 시즌</Text>
              <Text style={[styles.total, { color: ink }]}>{logs.length}경기</Text>
              <Text style={[styles.results, { color: colors.textMuted }]}>{results}</Text>
              <StampMark size={92} style={styles.stamp} />
            </View>
            <View style={styles.tear}>
              <Svg width={12} height={26}><Path d="M0 0H12V26H0V25A12 12 0 0 0 0 1Z" fill={colors.bgCard} /></Svg>
              <View style={[styles.line, paper]}>
                <Svg width="100%" height={26}><Line x1="8" y1="13" x2="100%" y2="13" stroke={colors.borderColor} strokeWidth={2} strokeDasharray="6 5" /></Svg>
              </View>
              <Svg width={12} height={26}><Path d="M12 0H0V26H12V25A12 12 0 0 1 12 1Z" fill={colors.bgCard} /></Svg>
            </View>
            <View style={[styles.lower, paper]}>
              <ScrollView style={styles.list} contentContainerStyle={styles.months} alwaysBounceVertical={false}>
                {months.map((month) => {
                  const games = logs.filter((log) => log.date.startsWith(month));
                  const label = `${seasons.length > 1 ? `${month.slice(2, 4)}년 ` : ''}${Number(month.slice(5))}월`;
                  return (
                    <View key={month} style={styles.month} accessible accessibilityLabel={`${label} ${games.map(rivalOf).join(', ')}`}>
                      <Text style={[styles.monthText, { color: colors.textBody, width: seasons.length > 1 ? 82 : 38 }]}>{label}</Text>
                      <View style={styles.badges}>{games.map((log) => <TeamBadge key={log.id} teamName={rivalOf(log)} size={30} />)}</View>
                    </View>
                  );
                })}
              </ScrollView>
              <View style={styles.foot}>
                <Text style={[styles.ask, { color: colors.textBody }]}>세부사항도 입력할까요?</Text>
                {points > 0 ? (
                  <View style={styles.points} accessible accessibilityLabel={`${points.toLocaleString()}포인트를 받았어요`}>
                    <View style={styles.coin}><Text style={styles.coinText}>P</Text></View>
                    <Text style={[styles.pointsText, { color: colors.textMuted }]}>+{points.toLocaleString()}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.buttons}>
                <PressableScale containerStyle={styles.grow} style={[styles.btn, { backgroundColor: colors.bgTag }]} onPress={() => leave(onClose)}>
                  <Text style={[styles.btnText, { color: colors.textBody }]}>나중에</Text>
                </PressableScale>
                <PressableScale containerStyle={styles.grow} style={[styles.btn, { backgroundColor: ink }]} onPress={() => leave(onDetails)}>
                  <Text style={[styles.btnText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>입력하기</Text>
                </PressableScale>
              </View>
            </View>
          </Animated.View>
        ) : (
          <Pressable style={styles.stage} onPress={() => setDone(true)} accessibilityRole="button" accessibilityLabel={`${logs.length}경기 기록 완료, 목록 보기`}>
            <Animated.View style={[styles.pile, { opacity: pile, transform: [{ translateY: pile.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }] }]}>
              <View style={styles.slot}>
                {logs.map((log, i) => <Ticket key={log.id} log={log} theme={theme} clock={clock} plan={plan} index={i} width={screen.width} />)}
              </View>
            </Animated.View>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 28 },
  pile: { width: '100%', maxWidth: 340 },
  slot: { height: 190 },
  ticket: { position: 'absolute', left: 0, top: 0, boxShadow: '0 4px 16px rgba(0, 18, 46, 0.18)' },
  card: { width: '100%', maxWidth: 350, borderRadius: Radius.sheet, boxShadow: Popup.card },
  upper: { borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, paddingHorizontal: 24, paddingTop: 26, paddingBottom: 12 },
  season: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  total: { fontSize: 42, lineHeight: 52, fontWeight: '900', letterSpacing: -1 },
  results: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  stamp: { right: 16, top: 18 },
  // The pieces overlap by a pixel, so no line shows between them.
  tear: { flexDirection: 'row', height: 26, marginVertical: -1 },
  line: { flex: 1, marginHorizontal: -1 },
  lower: { flexShrink: 1, borderBottomLeftRadius: Radius.sheet, borderBottomRightRadius: Radius.sheet, paddingHorizontal: 18, paddingBottom: 18 },
  list: { flexGrow: 0, flexShrink: 1, marginHorizontal: -18 },
  months: { paddingHorizontal: 24, paddingVertical: 10, gap: 14 },
  month: { flexDirection: 'row' },
  monthText: { fontSize: 15, lineHeight: 30, fontWeight: '700' },
  badges: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingHorizontal: 6, marginTop: 12 },
  ask: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  points: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pointsText: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  coin: { width: 17, height: 17, borderRadius: 9, backgroundColor: Gold, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#5A4200', fontSize: 10.5, lineHeight: 13, fontWeight: '900' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 14 },
  grow: { flex: 1 },
  btn: { minHeight: 50, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15.5, fontWeight: '800' },
});
