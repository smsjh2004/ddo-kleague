import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import { formatWon } from '../../utils/format';
import { useReduceMotion } from '../../utils/motion';

const CATEGORY = { ticket: '티켓', food: '식음료', transport: '교통', goods: '굿즈' };

// Stored values carry a leading emoji (e.g. "☀️맑음"); show the words.
const plain = (value) => (value || '').replace(/^[^\p{L}\p{N}]+/u, '');

// Everything about the day except the review and hashtags, behind 더보기. It
// stays hidden until that is tapped, then slides out from under it. Nothing comes
// after it on the page, so only transforms move and no layout is animated.
export default function LogFacts({ theme, log, goods = [], expenses = [], onExpand }) {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0); // 0 = not on the page
  const [mounted, setMounted] = useState(false);
  const shown = useRef(new Animated.Value(0)).current;
  const reduce = useReduceMotion();

  useEffect(() => {
    if (!mounted || (open && !height)) return undefined;
    const animation = Animated.timing(shown, {
      toValue: open ? 1 : 0,
      duration: reduce ? 0 : open ? 300 : 200,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => { if (finished && !open) { setMounted(false); setHeight(0); } });
    return () => animation.stop();
  }, [open, mounted, height, reduce, shown]);

  const toggle = () => {
    if (!open) setMounted(true);
    setOpen(!open);
  };
  const place = (e) => {
    if (!height && open) onExpand?.();
    setHeight(e.nativeEvent.layout.height);
  };
  const colors = Colors[theme];
  const companion = log.companion ?? '혼관';
  const weather = plain(log.weather);
  const judged = log.refereeScore !== undefined && log.refereeScore !== null;

  const rows = [
    companion && ['함께', companion],
    weather && ['날씨', weather],
    judged && ['판정', `${log.refereeScore}점`],
    log.refereeName && ['심판', log.refereeName],
    goods.length > 0 && ['착용', goods.map((g) => g.name).join(', ')],
    ...expenses.map((e) => [CATEGORY[e.category] || '기타', `${formatWon(e.amount)}${e.memo ? ` · ${e.memo}` : ''}`]),
  ].filter(Boolean);
  if (rows.length === 0) return null;

  return (
    <View>
      <TouchableOpacity
        style={styles.line}
        onPress={toggle}
        activeOpacity={0.6}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? '그날의 기록 접기' : '그날의 기록 더보기'}
      >
        <Text style={[styles.more, { color: colors.textMuted }]}>{open ? '접기' : '더보기'}</Text>
        <Animated.View style={{ transform: [{ rotate: shown.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
          <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
        </Animated.View>
      </TouchableOpacity>
      {mounted && (
        <View style={styles.clip} onLayout={place}>
          <Animated.View style={[styles.rows, { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-height, 0] }) }] }]}>
          {rows.map(([label, value], i) => (
            <View key={i} style={styles.row}>
              <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[styles.value, { color: colors.textBody }]}>{value}</Text>
            </View>
          ))}
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, minHeight: 44, paddingRight: 16 },
  more: { fontSize: 14, fontWeight: '600' },
  clip: { overflow: 'hidden' },
  rows: { gap: 8, paddingBottom: 4 },
  row: { flexDirection: 'row', gap: 12 },
  label: { width: 44, fontSize: 13, fontWeight: '600' },
  value: { flex: 1, fontSize: 13, fontWeight: '700' },
});
