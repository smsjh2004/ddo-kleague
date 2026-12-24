import React, { useState } from 'react';
import { Animated, Text, View, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import { recordOf } from '../utils/achievements';
import Ionicons from '@expo/vector-icons/Ionicons';
import GoodsModal from './GoodsModal';
import GoodsDetailScreen from './GoodsDetailScreen';
import useBack from '../hooks/useBack';
import DetailLayer from '../components/ui/DetailLayer';
import usePhotoTransition from '../hooks/usePhotoTransition';
import LogDetailModal from '../components/LogDetailModal';
import ScreenHeader, { headerAction } from '../components/ui/ScreenHeader';

const PHOTO_CORNERS = { borderTopLeftRadius: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderBottomRightRadius: 12 };

export default function GoodsScreen({
  theme = 'light',
  goods = [],
  goodsLogLinks = [],
  logs = [],
  myTeam,
  expenses = [],
  author,
  onBack,
  onSaveGoods,
  onDeleteGoods,
}) {
  const activeColors = Colors[theme];

  const [goodsModalVisible, setGoodsModalVisible] = useState(false);
  const [editingGoods, setEditingGoods] = useState(null);
  const [viewingGoodsId, setViewingGoodsId] = useState(null);

  const getGoodsStats = (goodsId) => {
    const linkedLogIds = goodsLogLinks.filter((l) => l.goods_id === goodsId).map((l) => l.diary_log_id);
    const linkedLogs = logs.filter((l) => linkedLogIds.includes(l.id));
    const record = recordOf(linkedLogs, myTeam);
    const winRate = record.played > 0 ? Math.round(record.winRate) : null;
    return { total: linkedLogs.length, winRate };
  };

  const openNew = () => {
    setEditingGoods(null);
    setGoodsModalVisible(true);
  };

  const openEdit = (item) => {
    setEditingGoods(item);
    setGoodsModalVisible(true);
  };

  const viewingGoods = goods.find((g) => g.id === viewingGoodsId) || null;

  const transition = usePhotoTransition({ onClosed: () => setViewingGoodsId(null) });
  const flightOf = (item) => ({ id: item.id, uri: item.photo_url, radii: PHOTO_CORNERS, targetRadius: 14 });
  const closeGoods = () => transition.close(viewingGoods?.photo_url ? flightOf(viewingGoods) : null);
  useBack(!!viewingGoods, closeGoods);

  // A game the goods were worn to opens over the goods, so Back lands on them again.
  const [viewingLog, setViewingLog] = useState(null);
  const logTransition = usePhotoTransition({ onClosed: () => setViewingLog(null) });

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader
        theme={theme}
        title="굿즈 보관함"
        onBack={onBack}
        right={(
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="굿즈 추가" onPress={openNew} style={headerAction} activeOpacity={0.7}>
            <Ionicons name="add" size={24} color={activeColors.textBody} />
          </TouchableOpacity>
        )}
      />

      <ScrollView contentContainerStyle={styles.scrollContainer}>

        {goods.length === 0 ? (
          <View style={[styles.emptyBox, { borderColor: activeColors.borderColor }]}>
            <Ionicons name="shirt-outline" size={32} color={activeColors.textMuted} />
            <Text style={[styles.emptyText, { color: activeColors.textMuted }]}>아직 굿즈가 없어요</Text>
            <TouchableOpacity style={[styles.emptyAddBtn, { backgroundColor: activeColors.brandNavy }]} onPress={openNew}>
              <Text style={styles.emptyAddBtnText}>굿즈 등록</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.grid}>
            {goods.map((item) => {
              const stats = getGoodsStats(item.id);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={styles.gridItem}
                  onPress={() => transition.open(flightOf(item), () => setViewingGoodsId(item.id))}
                  activeOpacity={0.8}
                >
                  <View style={styles.photoWrap}>
                    {item.photo_url ? (
                      <Animated.Image resizeMethod="resize" {...transition.thumbProps(item.id)} source={{ uri: item.photo_url }} style={[styles.photo, { opacity: transition.thumbOpacity(item.id) }]} />
                    ) : (
                      <View style={[styles.photo, styles.photoPlaceholder, { backgroundColor: activeColors.bgTag }]}>
                        <Ionicons name="shirt-outline" size={28} color={activeColors.textMuted} />
                      </View>
                    )}
                    {stats.winRate !== null && (
                      <View style={[styles.winRateBadge, { backgroundColor: activeColors.brandRed }]}>
                        <Text style={styles.winRateBadgeText}>착용 승률 {stats.winRate}%</Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.itemName, { color: activeColors.textBody }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.itemSub, { color: activeColors.textMuted }]}>
                    {stats.total > 0 ? `${stats.total}경기 착용` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {viewingGoods && (
        <DetailLayer transition={transition}>
          <GoodsDetailScreen
            theme={theme}
            goodsItem={viewingGoods}
            logs={logs}
            myTeam={myTeam}
            goodsLogLinks={goodsLogLinks}
            transition={transition}
            onBack={closeGoods}
            onOpenLog={(log) => logTransition.open({ id: log.id }, () => setViewingLog(log))}
            onEdit={() => openEdit(viewingGoods)}
            onDelete={(goodsId) => {
              onDeleteGoods(goodsId);
              setViewingGoodsId(null);
            }}
          />
        </DetailLayer>
      )}

      <LogDetailModal
        theme={theme}
        log={viewingLog}
        author={author}
        team={myTeam}
        goods={goods}
        goodsLogLinks={goodsLogLinks}
        expenses={expenses}
        transition={logTransition}
        onBack={() => logTransition.close(null)}
      />

      <GoodsModal
        visible={goodsModalVisible}
        onClose={() => setGoodsModalVisible(false)}
        theme={theme}
        editingGoods={editingGoods}
        onSave={(goodsItem) => {
          // Match-linking now happens from the diary write flow, not here -
          // pass an empty link list on create and leave existing links
          // untouched on edit (onSaveGoods only replaces links when asked to).
          onSaveGoods(goodsItem, editingGoods ? undefined : []);
          setGoodsModalVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 32,
    alignItems: 'center',
    gap: 10,
  },
  emptyText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyAddBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  emptyAddBtnText: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '900',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  gridItem: {
    width: '48%',
    marginBottom: 20,
  },
  photoWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  photo: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  winRateBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  winRateBadgeText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '900',
  },
  itemName: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
  itemSub: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
