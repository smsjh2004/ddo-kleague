import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from './ui/AppModal';
import Ionicons from '@expo/vector-icons/Ionicons';
import BottomInset from './BottomInset';
import SeasonChips from './ui/SeasonChips';
import { Colors } from '../constants/Colors';
import { SEASONS } from '../constants/TeamData';
import { webContentWidth } from '../constants/sharedStyles';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import { buildMonthGrid } from '../utils/date';

// Month-grid date picker in a bottom sheet. `value` and `onPick` use "YYYY-MM-DD".
export default function DatePickerSheet({ theme = 'light', visible, value, onPick, onClose }) {
  const colors = Colors[theme];
  const { translateY, panResponder } = useSwipeDismissModal(onClose);
  const [shown, setShown] = useState(new Date());
  const year = shown.getFullYear();
  const month = shown.getMonth();
  // Seasons to jump to; a coming season has no games yet.
  const seasons = SEASONS.filter((y) => y <= new Date().getFullYear());

  // Opens on the month of the chosen day.
  useEffect(() => {
    if (!visible) return;
    const chosen = new Date((value || '').trim());
    setShown(isNaN(chosen.getTime()) ? new Date() : chosen);
  }, [visible, value]);

  const { firstDayIndex, lastDate, prevLastDate, monthStr } = buildMonthGrid(year, month);

  return (
    <Modal animationType="slide" transparent statusBarTranslucent navigationBarTranslucent visible={visible} onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.sheet, { backgroundColor: colors.bgApp, transform: [{ translateY }] }]}>
          <View style={styles.dragArea} {...panResponder.panHandlers}>
            <View style={styles.drag} />
          </View>
          <Text style={[styles.title, { color: colors.brandNavy }]}>날짜 선택</Text>

          <SeasonChips
            theme={theme}
            seasons={seasons}
            value={year}
            onChange={(y) => setShown(new Date(y, month, 1))}
            withAll={false}
            style={styles.seasons}
          />
          <View style={styles.monthRow}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전" onPress={() => setShown(new Date(year, month - 1, 1))} style={styles.arrow}>
              <Ionicons name="chevron-back" size={20} color={colors.textBody} />
            </TouchableOpacity>
            <Text style={[styles.month, { color: colors.textBody }]}>{year}년 {month + 1}월</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음" onPress={() => setShown(new Date(year, month + 1, 1))} style={styles.arrow}>
              <Ionicons name="chevron-forward" size={20} color={colors.textBody} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {['일', '월', '화', '수', '목', '금', '토'].map((day, i) => (
              <View key={day} style={styles.weekCell}>
                <Text style={[styles.weekday, { color: i === 0 ? '#E30613' : i === 6 ? (theme === 'dark' ? '#5B8DEF' : '#0047A0') : colors.textMuted }]}>{day}</Text>
              </View>
            ))}
          </View>

          <View style={styles.grid}>
            {Array.from({ length: firstDayIndex }, (_, i) => (
              <View key={`prev-${i}`} style={styles.cell}>
                <Text style={[styles.outside, { color: colors.textMuted }]}>{prevLastDate - firstDayIndex + 1 + i}</Text>
              </View>
            ))}
            {Array.from({ length: lastDate }, (_, i) => {
              const day = `${monthStr}-${String(i + 1).padStart(2, '0')}`;
              const selected = value === day;
              return (
                <TouchableOpacity key={day} style={styles.cell} onPress={() => { onPick(day); onClose(); }}>
                  {/* Fixed-size circle: a radius on the percentage-width cell
                      looks circular only on narrow screens. */}
                  <View style={[styles.circle, selected && { backgroundColor: colors.brandRed }]}>
                    <Text style={[styles.day, { color: selected ? '#ffffff' : colors.textBody }]}>{i + 1}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={[styles.close, { backgroundColor: colors.bgTag }]} onPress={onClose}>
            <Text style={[styles.closeText, { color: colors.textBody }]}>닫기</Text>
          </TouchableOpacity>
          <BottomInset />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { ...webContentWidth, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 35 },
  dragArea: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  drag: { width: 36, height: 4, backgroundColor: '#D0D5DD', borderRadius: 2 },
  title: { fontSize: 16, fontWeight: '900', alignSelf: 'center', marginBottom: 15 },
  seasons: { marginBottom: 10 },
  monthRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, paddingHorizontal: 10 },
  arrow: { padding: 8 },
  month: { fontSize: 15, fontWeight: '800' },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  weekCell: { width: '14.28%', alignItems: 'center' },
  weekday: { fontSize: 11, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  cell: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center' },
  outside: { opacity: 0.3, fontSize: 12 },
  circle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  day: { fontSize: 12, fontWeight: '700' },
  close: { height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  closeText: { fontSize: 13, fontWeight: '800' },
});
