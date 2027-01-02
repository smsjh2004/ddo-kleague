import React, { useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from './ui/AppModal';
import BottomInset from './BottomInset';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import { Popup, Radius } from '../constants/theme';

const COLUMNS = 3;

// The phone's photos of one day. Tapping one adds it to the diary.
export default function DayPhotosSheet({ day, photos, theme = 'light', onPick, onOpenAll, onClose }) {
  const [busyId, setBusyId] = useState(null);
  const colors = Colors[theme];
  const ink = theme === 'dark' ? '#F2F4F7' : colors.brandNavy;
  const [year, month, date] = day.split('-').map(Number);

  const pick = async (asset) => {
    if (busyId) return;
    setBusyId(asset.id);
    await onPick(asset);
    setBusyId(null);
  };

  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" />
        <View style={[styles.sheet, { backgroundColor: colors.bgCard }]} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={[styles.title, { color: ink }]} accessibilityRole="header">{year}년 {month}월 {date}일</Text>
            <TouchableOpacity onPress={onOpenAll} style={[styles.all, { backgroundColor: colors.bgTag }]} accessibilityRole="button">
              <Text style={[styles.allText, { color: colors.textBody }]}>전체 사진</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={photos}
            keyExtractor={(asset) => asset.id}
            numColumns={COLUMNS}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.grid}
            ListEmptyComponent={<Text style={[styles.empty, { color: colors.textMuted }]}>이날 찍은 사진이 없어요</Text>}
            ListFooterComponent={<BottomInset />}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={[styles.cell, { backgroundColor: colors.bgTag }]}
                activeOpacity={0.7}
                onPress={() => pick(item)}
                accessibilityRole="button"
                accessibilityLabel={`사진 ${index + 1}`}
              >
                <Image source={{ uri: item.uri }} style={styles.image} resizeMethod="resize" />
                {busyId === item.id ? <View style={styles.busy}><ActivityIndicator color="#FFFFFF" /></View> : null}
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: Popup.dim, justifyContent: 'flex-end' },
  sheet: { ...webContentWidth, height: '72%', borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, overflow: 'hidden', boxShadow: Popup.sheet },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 14, paddingTop: 18, paddingBottom: 14 },
  title: { fontSize: 18, lineHeight: 25, fontWeight: '800' },
  all: { minHeight: 40, borderRadius: Radius.sm, paddingHorizontal: 14, justifyContent: 'center' },
  allText: { fontSize: 14, fontWeight: '700' },
  grid: { gap: 2, flexGrow: 1 },
  row: { gap: 2 },
  // A third of the row, also when the last row is not full.
  cell: { flex: 1, maxWidth: `${100 / COLUMNS}%`, aspectRatio: 1 },
  image: { width: '100%', height: '100%' },
  busy: { ...StyleSheet.absoluteFill, backgroundColor: Popup.dim, alignItems: 'center', justifyContent: 'center' },
  empty: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 80 },
});
