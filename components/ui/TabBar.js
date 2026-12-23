import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import { haptic, useReduceMotion } from '../../utils/motion';
import PressableScale from './PressableScale';

const TABS = [
  { key: 'schedule', label: '일정', icon: 'calendar' },
  { key: 'record', label: '일지', icon: 'book' },
  { key: 'analysis', label: '분석', icon: 'stats-chart' },
  { key: 'wallet', label: '지출', icon: 'wallet' },
  { key: 'mypage', label: '마이', icon: 'person' },
];

const EDGE = 4;
const MARK = 28;

// v2 bottom tab bar: icon over label, the active tab marked by a top bar that
// slides over, a filled icon and bold text. Light haptic on change.
export default function TabBar({ active, onChange, theme = 'light' }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const accent = isDark ? colors.brandRed : colors.brandNavy;
  const activeInk = isDark ? '#F2F4F7' : colors.brandNavy;

  const index = TABS.findIndex((tab) => tab.key === active);
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const mark = useRef(new Animated.Value(index)).current;
  const goal = useRef(index);
  const slide = (to) => {
    if (goal.current === to) return;
    goal.current = to;
    if (reduce) mark.setValue(to);
    else Animated.spring(mark, { toValue: to, damping: 22, stiffness: 260, mass: 0.9, useNativeDriver: true }).start();
  };
  // The tab may also change from elsewhere (Back, a match on the calendar).
  useEffect(() => { slide(index); });
  const slot = (width - EDGE * 2) / TABS.length;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist" style={[styles.bar, { backgroundColor: colors.bgApp, borderTopColor: colors.borderColor }]}>
      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, {
            backgroundColor: accent,
            left: EDGE + (slot - MARK) / 2,
            transform: [{ translateX: mark.interpolate({ inputRange: [0, 1], outputRange: [0, slot] }) }],
          }]}
        />
      )}
      {TABS.map((tab, i) => {
        const on = tab.key === active;
        return (
          <PressableScale
            key={tab.key}
            containerStyle={styles.slot}
            style={styles.tab}
            hapticOnPress={false}
            scaleTo={0.92}
            onPress={() => {
              if (!on) haptic.select();
              // Starts before the new screen is built, which can take a moment.
              slide(i);
              onChange(tab.key);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
          >
            <Ionicons name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? activeInk : colors.textMuted} />
            <Text style={[styles.label, { color: on ? activeInk : colors.textMuted, fontWeight: on ? '800' : '600' }]}>{tab.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingHorizontal: EDGE, paddingBottom: 6 },
  slot: { flex: 1 },
  tab: { height: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  indicator: { position: 'absolute', top: 0, width: MARK, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  label: { fontSize: 11 },
});
