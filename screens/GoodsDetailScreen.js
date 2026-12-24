import React, { useState } from 'react';
import { Animated, Text, View, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../constants/Colors';
import { OutcomeColors } from '../constants/theme';
import { sectionLabelBase } from '../constants/sharedStyles';
import { calculateOutcome, recordOf } from '../utils/achievements';
import { showAlert } from '../utils/appAlert';
import Ionicons from '@expo/vector-icons/Ionicons';
import ScreenHeader from '../components/ui/ScreenHeader';
import KebabMenu from '../components/ui/KebabMenu';
import PhotoViewer from '../components/ui/PhotoViewer';

const CATEGORY_LABELS = {
  jersey: { label: '유니폼', emoji: '👕' },
  muffler: { label: '머플러', emoji: '🧣' },
  etc: { label: '기타', emoji: '🎽' },
};

export default function GoodsDetailScreen({
  theme = 'light',
  goodsItem,
  logs = [],
  myTeam,
  goodsLogLinks = [],
  transition,
  onBack,
  onOpenLog,
  onEdit,
  onDelete,
}) {
  const activeColors = Colors[theme];
  const [photoIndex, setPhotoIndex] = useState(null);

  const linkedLogIds = goodsLogLinks.filter((l) => l.goods_id === goodsItem.id).map((l) => l.diary_log_id);
  const linkedLogs = logs.filter((l) => linkedLogIds.includes(l.id));
  const { wins, draws, losses, played, winRate: rate } = recordOf(linkedLogs, myTeam);
  const winRate = played > 0 ? Math.round(rate) : null;
  const category = CATEGORY_LABELS[goodsItem.category] || CATEGORY_LABELS.etc;

  const confirmDelete = () => {
    showAlert('굿즈 삭제', '이 굿즈를 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => onDelete(goodsItem.id) },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader
        theme={theme}
        title="굿즈 상세"
        onBack={onBack}
        right={(
          <KebabMenu
            theme={theme}
            items={[
              { icon: 'create-outline', label: '수정', onPress: onEdit },
              { icon: 'trash-outline', label: '삭제', danger: true, onPress: confirmDelete },
            ]}
          />
        )}
      />

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {goodsItem.photo_url ? (
          <TouchableOpacity activeOpacity={0.9} onPress={() => setPhotoIndex(0)} accessibilityRole="button" accessibilityLabel="사진 크게 보기">
            <Animated.Image {...transition.targetProps} source={{ uri: goodsItem.photo_url }} style={[styles.photo, { opacity: transition.target }]} />
          </TouchableOpacity>
        ) : (
          <View style={[styles.photo, styles.photoPlaceholder, { backgroundColor: activeColors.bgTag }]}>
            <Ionicons name="shirt-outline" size={40} color={activeColors.textMuted} />
          </View>
        )}

        <View style={styles.titleRow}>
          <Text style={[styles.name, { color: activeColors.textBody }]}>{goodsItem.name}</Text>
          <View style={[styles.categoryChip, { backgroundColor: activeColors.bgTag }]}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: activeColors.textBody }}>
              {category.emoji} {category.label}
            </Text>
          </View>
        </View>

        <View style={[styles.statsCard, { backgroundColor: activeColors.brandNavy }]}>
          {winRate !== null ? (
            <>
              <Text style={styles.winRateValue}>{winRate}%</Text>
              <Text style={styles.winRateLabel}>착용 승률</Text>
              <View style={styles.statsSubRow}>
                <Text style={styles.statsSubText}>{played}전 {wins}승 {draws}무 {losses}패</Text>
              </View>
            </>
          ) : (
            <Text style={styles.noStatsText}>아직 입고 간 경기가 없어요</Text>
          )}
        </View>

        {linkedLogs.length > 0 && (
          <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>착용한 경기 {linkedLogs.length}</Text>
        )}
        {linkedLogs.map((log) => {
            const outcome = calculateOutcome(log, myTeam);
            return (
              <TouchableOpacity
                key={log.id}
                style={[styles.logRow, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]}
                onPress={() => onOpenLog(log)}
                activeOpacity={0.7}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.logDate, { color: activeColors.textMuted }]}>{log.date}</Text>
                  <Text style={[styles.logMatch, { color: activeColors.textBody }]} numberOfLines={1}>
                    {log.homeTeam} {log.homeScore}:{log.awayScore} {log.awayTeam}
                  </Text>
                </View>
                <View style={[styles.outcomeBadge, { backgroundColor: `${OutcomeColors[outcome]}22` }]}>
                  <Text style={[styles.outcomeText, { color: OutcomeColors[outcome] }]}>{outcome}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={activeColors.textMuted} style={styles.logArrow} />
              </TouchableOpacity>
            );
        })}
      </ScrollView>
      {!!goodsItem.photo_url && <PhotoViewer photos={[goodsItem.photo_url]} index={photoIndex} onClose={() => setPhotoIndex(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  photo: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    marginBottom: 16,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  name: {
    fontSize: 18,
    fontWeight: '900',
    flex: 1,
  },
  categoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statsCard: {
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 20,
  },
  winRateValue: {
    color: '#ffffff',
    fontSize: 30,
    fontWeight: '900',
  },
  winRateLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
  },
  statsSubRow: {
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    paddingTop: 10,
  },
  statsSubText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  noStatsText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12.5,
    fontWeight: '700',
  },
  sectionLabel: {
    ...sectionLabelBase,
    marginBottom: 10,
    marginLeft: 2,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  logArrow: { marginLeft: 8 },
  logDate: {
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 2,
  },
  logMatch: {
    fontSize: 13,
    fontWeight: '800',
  },
  outcomeBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outcomeText: {
    fontSize: 13,
    fontWeight: '900',
  },
});
