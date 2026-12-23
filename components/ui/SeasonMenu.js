import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import { SEASONS } from '../../constants/TeamData';
import PopupMenu from './PopupMenu';

// The year beside a month title; tapping it drops down the seasons.
export default function SeasonMenu({ theme = 'light', year, onChange }) {
  const muted = Colors[theme].textMuted;
  return (
    <PopupMenu
      theme={theme}
      align="left"
      hitSlop={10}
      style={styles.button}
      accessibilityLabel={`${year} 시즌, 다른 시즌 고르기`}
      items={SEASONS.map((season) => ({ label: `${season} 시즌`, selected: season === year, onPress: () => onChange(season) }))}
    >
      {(open) => (
        <>
          <Text style={[styles.year, { color: muted }]}>{year}</Text>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={13} color={muted} />
        </>
      )}
    </PopupMenu>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  year: { fontSize: 15, fontWeight: '700' },
});
