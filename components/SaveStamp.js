import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import Modal from './ui/AppModal';
import { Colors } from '../constants/Colors';
import { Gold } from '../constants/theme';
import { useReduceMotion } from '../utils/motion';
import TeamBadge from './TeamBadge';
import StampMark from './ui/StampMark';

// Long enough to read the points; a tap closes it sooner.
const HOLD = 1300;

// A new diary entry gets its ticket stamped, and the points it earned show up as
// the stamp lands. Mounted once at the app root; the achievement popups wait in
// `then`, so modals never stack.
let listener = null;

export function showSaveStamp(log, points, then) {
  if (listener) listener({ log, points, then });
  else then?.();
}

export default function SaveStamp({ theme = 'light' }) {
  const [job, setJob] = useState(null);
  const reduce = useReduceMotion();
  const ticket = useRef(new Animated.Value(0)).current;
  const hit = useRef(new Animated.Value(0)).current;
  const earned = useRef(new Animated.Value(0)).current;
  const finish = useRef(() => {});
  const landed = useRef(() => {});
  const colors = Colors[theme];

  useEffect(() => {
    listener = setJob;
    return () => { listener = null; };
  }, []);

  useEffect(() => {
    if (!job) return undefined;
    let done = false;
    let hold;
    const run = (value, toValue, duration, easing) => Animated.timing(value, { toValue, duration, easing, useNativeDriver: true });
    [ticket, hit, earned].forEach((v) => v.setValue(0));
    finish.current = () => {
      if (done) return;
      done = true;
      clearTimeout(hold);
      run(ticket, 0, 160, Easing.in(Easing.quad)).start(() => {
        setJob(null);
        // Let this modal finish closing before the next one opens.
        if (job.then) setTimeout(job.then, 120);
      });
    };
    landed.current = () => {
      if (done) return;
      // The ticket gives way under the stamp, then springs back.
      Animated.sequence([
        run(hit, 1, 60, Easing.out(Easing.quad)),
        Animated.spring(hit, { toValue: 0, damping: 7, stiffness: 260, useNativeDriver: true }),
      ]).start();
      run(earned, 1, 220, Easing.out(Easing.cubic)).start();
      hold = setTimeout(() => finish.current(), HOLD);
    };
    if (reduce) {
      ticket.setValue(1);
      earned.setValue(1);
      hold = setTimeout(() => finish.current(), HOLD);
      return () => clearTimeout(hold);
    }
    const enter = run(ticket, 1, 300, Easing.out(Easing.cubic));
    enter.start();
    return () => { enter.stop(); clearTimeout(hold); };
  }, [job, ticket, hit, earned, reduce]);

  if (!job) return null;
  const { log, points } = job;
  const ink = theme === 'dark' ? '#F2F4F7' : '#001C48';

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => finish.current()}>
      <Pressable style={styles.fill} onPress={() => finish.current()} accessibilityRole="button" accessibilityLabel={points > 0 ? `직관 기록 완료, ${points.toLocaleString()}포인트 받음, 닫기` : '직관 기록 완료, 닫기'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: ticket }]} />
        <Animated.View
          style={[styles.ticket, { backgroundColor: colors.bgCard }, {
            opacity: ticket,
            transform: [
              { translateY: ticket.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) },
              { scale: hit.interpolate({ inputRange: [-1, 0, 1], outputRange: [1.05, 1, 0.95] }) },
            ],
          }]}
        >
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>{[log.date.replace(/-/g, '.'), log.stadium].filter(Boolean).join(' · ')}</Text>
          <View style={styles.match}>
            <View style={styles.team}>
              <TeamBadge teamName={log.homeTeam} size={36} />
              <Text style={[styles.name, { color: colors.textBody }]} numberOfLines={1}>{log.homeTeam}</Text>
            </View>
            <Text style={[styles.score, { color: ink }]}>{log.homeScore} : {log.awayScore}</Text>
            <View style={styles.team}>
              <TeamBadge teamName={log.awayTeam} size={36} />
              <Text style={[styles.name, { color: colors.textBody }]} numberOfLines={1}>{log.awayTeam}</Text>
            </View>
          </View>
          {points > 0 ? (
            <Animated.View
              style={[styles.earned, {
                opacity: earned,
                transform: [{ translateY: earned.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
              }]}
            >
              <View style={styles.coin}><Text style={styles.coinText}>P</Text></View>
              <Text style={[styles.earnedText, { color: ink }]}>+{points.toLocaleString()}</Text>
            </Animated.View>
          ) : null}
          <StampMark size={96} slam delay={420} onLand={() => landed.current()} style={styles.stamp} />
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  dim: { backgroundColor: 'rgba(0, 18, 46, 0.6)' },
  ticket: { width: '100%', maxWidth: 340, borderRadius: 18, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 78 },
  meta: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  match: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  team: { flex: 1, alignItems: 'center', gap: 8 },
  name: { fontSize: 13, fontWeight: '800' },
  score: { fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  earned: { position: 'absolute', left: 20, bottom: 24, flexDirection: 'row', alignItems: 'center', gap: 6 },
  earnedText: { fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  coin: { width: 20, height: 20, borderRadius: 10, backgroundColor: Gold, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#5A4200', fontSize: 12, fontWeight: '900' },
  stamp: { right: 14, bottom: -24 },
});
