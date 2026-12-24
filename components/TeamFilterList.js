import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../constants/Colors';
import { TEAM_COLORS, regionName } from '../constants/TeamData';
import TeamBadge from './TeamBadge';

const WITH_COLORS = new Set(Object.values(TEAM_COLORS).map((c) => c.name));
export const hasTeamColors = (name) => WITH_COLORS.has(name);

// Clubs by league, four to a row, under a line per league.
// Clubs without known colors go without a badge: a page of grey dots says nothing.
export default function TeamFilterList({ theme, groups, value, onChange }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const fill = isDark ? '#F2F4F7' : colors.brandNavy;
  const onFill = isDark ? '#0E1116' : '#FFFFFF';

  const renderCell = (name, label) => {
    const on = value === name;
    return (
      <TouchableOpacity
        key={name || 'all'}
        style={[styles.cell, on && { backgroundColor: fill }]}
        onPress={() => onChange(name)}
        activeOpacity={0.7}
        accessibilityRole="radio"
        accessibilityLabel={name || label}
        accessibilityState={{ selected: on }}
      >
        {hasTeamColors(name) && <TeamBadge teamName={name} size={18} />}
        <Text numberOfLines={1} style={[styles.name, { color: on ? onFill : colors.textBody }]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View>
      <View style={styles.grid}>{renderCell('', '모든 팀')}</View>
      {groups.map(({ key, label, teams }) => (
        <View key={key} style={[styles.group, { borderTopColor: colors.borderColor }]}>
          <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
          <View style={styles.grid}>{teams.map((name) => renderCell(name, regionName(name)))}</View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderTopWidth: 1, marginTop: 8, paddingTop: 12 },
  label: { fontSize: 12, fontWeight: '800', marginBottom: 2, paddingHorizontal: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '25%', height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, borderRadius: 12 },
  name: { flexShrink: 1, fontSize: 14, fontWeight: '700' },
});
