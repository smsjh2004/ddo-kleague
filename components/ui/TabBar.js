import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { haptic } from '../../utils/motion';
import PressableScale from './PressableScale';

export const TABS = [
  { key: 'schedule', label: '일정', icon: 'calendar' },
  { key: 'record', label: '일지', icon: 'book' },
  { key: 'analysis', label: '분석', icon: 'stats-chart' },
  { key: 'wallet', label: '지출', icon: 'wallet' },
  { key: 'mypage', label: '마이', icon: 'person' },
];

// v2 bottom tab bar: icon over label, the active tab marked by a top bar,
// a filled icon and bold text. Light haptic on change.
export default function TabBar({ active, onChange, theme = 'light' }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const accent = isDark ? colors.brandRed : colors.brandNavy;
  const activeInk = isDark ? '#F2F4F7' : colors.brandNavy;

  return (
    <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: colors.bgApp, borderTopColor: colors.borderColor }]}>
      {TABS.map((tab) => {
        const on = tab.key === active;
        return (
          <PressableScale
            key={tab.key}
            containerStyle={styles.slot}
            style={styles.tab}
            hapticOnPress={false}
            scaleTo={0.92}
            onPress={() => { if (!on) haptic.select(); onChange(tab.key); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tab.label}
          >
            <View style={[styles.indicator, { backgroundColor: on ? accent : 'transparent' }]} />
            <Ionicons name={on ? tab.icon : `${tab.icon}-outline`} size={22} color={on ? activeInk : colors.textMuted} />
            <Text style={[styles.label, { color: on ? activeInk : colors.textMuted, fontWeight: on ? '800' : '600' }]}>{tab.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingHorizontal: 4, paddingBottom: 6 },
  slot: { flex: 1 },
  tab: { height: 58, alignItems: 'center', justifyContent: 'center', gap: 3 },
  indicator: { position: 'absolute', top: 0, width: 28, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  label: { fontSize: 11 },
});
