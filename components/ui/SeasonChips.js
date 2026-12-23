import React from 'react';
import { ScrollView, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';

// One row of season filters. `value` is a year, or 'all' when `withAll` is set.
export default function SeasonChips({ theme = 'light', seasons, value, onChange, withAll = true, style }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const fill = isDark ? '#F2F4F7' : colors.brandNavy;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.scroll, style]} contentContainerStyle={styles.row}>
      {[...(withAll ? ['all'] : []), ...seasons].map((s) => {
        const on = value === s;
        return (
          <TouchableOpacity
            key={s}
            onPress={() => onChange(s)}
            hitSlop={{ top: 6, bottom: 6 }}
            style={[styles.chip, { backgroundColor: on ? fill : colors.bgCard, borderColor: on ? fill : colors.borderColor }]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.text, { color: on ? (isDark ? '#0E1116' : '#FFFFFF') : colors.textBody }]}>
              {s === 'all' ? '전체 시즌' : `${s} 시즌`}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  row: { flexDirection: 'row', gap: 8 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  text: { fontSize: 13, fontWeight: '700' },
});
