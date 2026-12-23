import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Text, StyleSheet } from 'react-native';
import { getRefereeStatus } from '../../utils/refereeStatus';
import { useReduceMotion } from '../../utils/motion';
import RollingNumber from './RollingNumber';

// Referee verdict on the same faces the diary form uses: five zones from
// worst to best, the average marked on a scale under them. The face of the
// average's zone stands out; the rest stay faint.
export default function RefereeMeter({ value, zones, ink, track, muted, message }) {
  const reduce = useReduceMotion();
  const slide = useRef(new Animated.Value(reduce ? value : 0)).current;
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (reduce) slide.setValue(value);
    else Animated.timing(slide, { toValue: value, duration: 800, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [value, reduce]);

  const active = zones.findIndex((z) => value >= (z.from === 0 ? 0 : z.from + 1) && value <= z.to);
  const markerX = slide.interpolate({ inputRange: [0, 100], outputRange: [0, width] });

  return (
    <View accessible accessibilityLabel={`심판 판정 평균 ${value}점, ${message}`}>
      <View style={styles.scoreRow}>
        <View style={styles.scoreValue}>
          <RollingNumber style={[styles.score, { color: ink }]}>{value}</RollingNumber>
          <Text style={[styles.max, { color: muted }]}> / 100</Text>
        </View>
      </View>

      <View style={styles.faces}>
        {zones.map((z, i) => {
          const on = i === active;
          // A representative score inside the zone picks its face.
          const face = getRefereeStatus(Math.round((z.from + z.to) / 2)).emoji;
          return (
            <View key={z.label} style={styles.faceCol}>
              <Text style={[styles.face, on ? styles.faceOn : { opacity: z.count > 0 ? 0.55 : 0.25 }]}>{face}</Text>
              <Text style={[styles.faceLabel, { color: on ? ink : muted, fontWeight: on ? '900' : '700' }]}>{z.label}</Text>
              <RollingNumber style={[styles.faceCount, { color: on ? ink : muted }]}>{z.count}경기</RollingNumber>
            </View>
          );
        })}
      </View>

      <View style={styles.scaleWrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={[styles.scale, { backgroundColor: track }]}>
          <Animated.View style={[styles.fill, { backgroundColor: ink, transform: [{ translateX: Animated.subtract(markerX, width) }] }]} />
        </View>
        <Animated.View style={[styles.marker, { borderColor: ink, backgroundColor: track, transform: [{ translateX: markerX }] }]} />
      </View>
      <View style={styles.ends}>
        <Text style={[styles.endText, { color: muted }]}>0</Text>
        <Text style={[styles.endText, { color: muted }]}>100</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  scoreValue: { flexDirection: 'row', alignItems: 'baseline' },
  score: { fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  max: { fontSize: 14, fontWeight: '700' },
  faces: { flexDirection: 'row', justifyContent: 'space-between' },
  faceCol: { flex: 1, alignItems: 'center', gap: 2 },
  face: { fontSize: 26, height: 46, lineHeight: 46, textAlign: 'center' },
  faceOn: { fontSize: 38, opacity: 1 },
  faceLabel: { fontSize: 12, marginTop: 2 },
  faceCount: { fontSize: 11, fontWeight: '600' },
  scaleWrap: { marginTop: 16, height: 20, justifyContent: 'center' },
  scale: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 3 },
  marker: { position: 'absolute', left: -10, width: 20, height: 20, borderRadius: 10, borderWidth: 4 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  endText: { fontSize: 11, fontWeight: '600' },
});
