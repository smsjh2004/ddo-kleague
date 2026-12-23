import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';

// Top bar of every pushed screen: back arrow, centered title, and an optional
// action on the right (`right`, rendered in a 56pt slot so the title stays
// centered either way).
export default function ScreenHeader({ theme = 'light', title, onBack, right = null }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  return (
    <View style={[styles.bar, { backgroundColor: colors.bgApp, borderBottomColor: colors.borderColor }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="뒤로 가기" onPress={onBack} style={styles.slot} activeOpacity={0.7}>
        <Ionicons name="arrow-back" size={22} color={colors.textBody} />
      </TouchableOpacity>
      <Text style={[styles.title, { color: isDark ? '#ffffff' : colors.brandNavy }]} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.slot}>{right}</View>
    </View>
  );
}

// For a `right` action: fills the slot so the whole 56pt square is tappable.
export const headerAction = { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' };

const styles = StyleSheet.create({
  bar: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  slot: headerAction,
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '900',
  },
});
