import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line, Circle } from 'react-native-svg';
import { useReduceMotion } from '../../utils/motion';

// Half-dial for the average referee score. Each zone is its own arc, the
// needle points at the average, and swings in once when the card appears.
const W = 240;
const H = 140;
const CX = W / 2;
const CY = 124;
const R = 96;
const STROKE = 16;
const GAP = 1.6; // score units of gap between zones

const point = (value, radius) => {
  const angle = Math.PI * (1 - value / 100);
  return [CX + radius * Math.cos(angle), CY - radius * Math.sin(angle)];
};
const arc = (from, to) => {
  const [x1, y1] = point(from, R);
  const [x2, y2] = point(to, R);
  return `M ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2}`;
};

export default function RefereeMeter({ value, zones, ink, track, muted, message }) {
  const reduce = useReduceMotion();
  const swing = useRef(new Animated.Value(reduce ? value : 0)).current;
  const [shown, setShown] = useState(reduce ? value : 0);

  useEffect(() => {
    const id = swing.addListener(({ value: v }) => setShown(v));
    if (reduce) {
      swing.setValue(value);
    } else {
      Animated.timing(swing, { toValue: value, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    }
    return () => swing.removeListener(id);
  }, [value, reduce]);

  const [nx, ny] = point(shown, R - STROKE - 6);
  return (
    <View style={styles.wrap} accessible accessibilityLabel={`심판 판정 평균 ${value}점, ${message}`}>
      <Svg width="100%" height={undefined} viewBox={`0 0 ${W} ${H}`} style={{ aspectRatio: W / H }}>
        {zones.map((z) => (
          <Path
            key={z.label}
            d={arc(z.from + (z.from > 0 ? GAP / 2 : 0), z.to - (z.to < 100 ? GAP / 2 : 0))}
            stroke={z.count > 0 ? z.color : track}
            strokeWidth={STROKE}
            strokeLinecap="butt"
            fill="none"
          />
        ))}
        <Line x1={CX} y1={CY} x2={nx} y2={ny} stroke={ink} strokeWidth={4} strokeLinecap="round" />
        <Circle cx={CX} cy={CY} r={8} fill={ink} />
      </Svg>
      {/* Under the hub, so the needle never crosses the number. */}
      <Text style={[styles.score, { color: ink }]}>{value}<Text style={[styles.max, { color: muted }]}> / 100</Text></Text>
      <Text style={[styles.message, { color: ink }]}>{message}</Text>
      <View style={styles.zones}>
        {zones.map((z) => (
          <View key={z.label} style={styles.zone}>
            <View style={[styles.dot, { backgroundColor: z.color }]} />
            <Text style={[styles.zoneText, { color: muted }]}>{z.label} {z.count}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'stretch', paddingHorizontal: 16 },
  score: { textAlign: 'center', fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'], marginTop: 6 },
  max: { fontSize: 14, fontWeight: '700' },
  message: { textAlign: 'center', fontSize: 15, fontWeight: '800', marginTop: 2 },
  zones: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginHorizontal: -16 },
  zone: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  zoneText: { fontSize: 12, fontWeight: '600' },
});
