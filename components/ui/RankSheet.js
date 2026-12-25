import React from 'react';
import { Animated, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from './AppModal';
import Ionicons from '@expo/vector-icons/Ionicons';
import BottomInset from '../BottomInset';
import { Colors } from '../../constants/Colors';
import { webContentWidth } from '../../constants/sharedStyles';
import useSwipeDismissModal from '../../hooks/useSwipeDismissModal';

// The full ranking behind 전체 보기: rate on the right, and a bar as long as the
// row filled by wins, then draws; what stays empty was lost.
export default function RankSheet({ theme, visible, onClose, title, list, last = null, leading }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const { translateY, panResponder } = useSwipeDismissModal(onClose);

  const renderRow = (item, idx) => (
    <View key={idx === null ? 'last' : item.name} style={[styles.row, idx !== 0 && { borderTopWidth: 1, borderTopColor: colors.dividerColor }]}>
      <View style={styles.top}>
        {idx !== null && <Text numberOfLines={1} style={[styles.no, { color: idx < 3 ? ink : colors.textMuted }]}>{idx + 1}</Text>}
        {leading?.(item, idx)}
        <Text numberOfLines={1} style={[styles.name, { color: colors.textBody }]}>{item.name}</Text>
        <Text numberOfLines={1} style={[styles.rate, { color: ink }]}>{Math.round(item.winRate)}%</Text>
      </View>
      <View style={[styles.bar, { backgroundColor: colors.bgTag }]}>
        {item.wins > 0 && <View style={{ flex: item.wins, backgroundColor: ink }} />}
        {item.draws > 0 && <View style={{ flex: item.draws, backgroundColor: isDark ? '#667085' : '#98A2B3' }} />}
        {item.losses > 0 && <View style={{ flex: item.losses }} />}
      </View>
      <View style={styles.bottom}>
        <Text numberOfLines={1} style={[styles.record, { color: colors.textMuted }]}>{item.wins}승 {item.draws}무 {item.losses}패</Text>
        <Text numberOfLines={1} style={[styles.record, { color: colors.textMuted }]}>{item.total}경기</Text>
      </View>
    </View>
  );

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.sheet, { backgroundColor: colors.bgCard, transform: [{ translateY }] }]}>
          <View {...panResponder.panHandlers}>
            <View style={styles.drag} />
            <View style={styles.header}>
              <Text style={[styles.title, { color: ink }]}>{title}</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} hitSlop={12}>
                <Ionicons name="close" size={24} color={colors.textBody} />
              </TouchableOpacity>
            </View>
          </View>
          <ScrollView contentContainerStyle={styles.list}>
            {list.map(renderRow)}
            {last && renderRow(last, null)}
          </ScrollView>
          <BottomInset />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.6)', justifyContent: 'flex-end' },
  sheet: { ...webContentWidth, width: '100%', maxHeight: '80%', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  drag: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD', alignSelf: 'center', marginTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  title: { fontSize: 20, fontWeight: '900' },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  row: { paddingVertical: 12, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  no: { minWidth: 20, fontSize: 15, fontWeight: '900', fontVariant: ['tabular-nums'] },
  name: { flex: 1, fontSize: 16, fontWeight: '800' },
  rate: { fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2 },
  bottom: { flexDirection: 'row', justifyContent: 'space-between' },
  record: { fontSize: 12.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
