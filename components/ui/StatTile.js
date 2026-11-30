import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Accent, Radius, Shadow } from '../../constants/theme';
import { Colors } from '../../constants/Colors';
import FadeInUp from './FadeInUp';

// Stat card from the design's StatTile component: light, dark or accent tone.
export default function StatTile({ label, value, hint, tone = 'light', theme = 'light', index = 0, style }) {
  const colors = Colors[theme];
  const tones = {
    light: { bg: colors.bgCard, ink: theme === 'dark' ? '#F2F4F7' : '#0B1F45', sub: colors.textMuted, line: colors.borderColor },
    dark: { bg: '#222833', ink: '#F2F4F7', sub: '#98A2B3', line: '#2A303B' },
    accent: { bg: theme === 'dark' ? '#EE3224' : '#0B1F45', ink: '#FFFFFF', sub: '#D0D5DD', line: 'transparent' },
  };
  const t = tones[tone] || tones.light;
  return (
    <FadeInUp index={index} style={[styles.tile, Shadow.card, { backgroundColor: t.bg, borderColor: t.line }, style]}>
      <Text style={[styles.label, { color: t.sub }]}>{label}</Text>
      <Text style={[styles.value, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {hint ? <Text style={[styles.hint, { color: t.sub }]} numberOfLines={1}>{hint}</Text> : <View />}
    </FadeInUp>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minHeight: 110, borderWidth: 1, borderRadius: Radius.lg, padding: 16, justifyContent: 'space-between' },
  label: { fontSize: 12, fontWeight: '700' },
  value: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  hint: { fontSize: 11, fontWeight: '700' },
});
