import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Pressable } from 'react-native';
import Modal from './ui/AppModal';
import CharacterAvatar from './CharacterAvatar';
import PressableScale from './ui/PressableScale';
import { Gold, Radius } from '../constants/theme';
import { Colors } from '../constants/Colors';
import { haptic, useReduceMotion } from '../utils/motion';

// Points sheet after a diary save. Mounted once at the app root; the
// achievement popups wait until this closes (see `then`), so two modals never
// stack.
let listener = null;

export function showReward(reward) {
  if (listener) listener(reward);
  else reward.then?.();
}

export default function RewardSheet({ theme = 'light' }) {
  const [reward, setReward] = useState(null);
  const reduce = useReduceMotion();
  const rise = useRef(new Animated.Value(0)).current;
  const colors = Colors[theme];
  const isDark = theme === 'dark';

  useEffect(() => {
    listener = (r) => setReward(r);
    return () => { listener = null; };
  }, []);

  useEffect(() => {
    if (!reward) return undefined;
    haptic.success();
    if (reduce) { rise.setValue(1); return undefined; }
    rise.setValue(0);
    const a = Animated.spring(rise, { toValue: 1, damping: 16, stiffness: 180, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [reward, reduce]);

  if (!reward) return null;
  const close = () => {
    const then = reward.then;
    setReward(null);
    // Let this modal finish closing before the next one opens.
    if (then) setTimeout(then, 250);
  };
  const { gain, levelUp, unlockedItems = [], look, mood, title, subtitle } = reward;
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <Pressable style={styles.dim} onPress={close} accessibilityLabel="닫기" />
      <Animated.View
        style={[styles.sheet, { backgroundColor: colors.bgCard },
          { transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }) }] }]}
        accessibilityViewIsModal
      >
        <View style={[styles.grab, { backgroundColor: colors.borderColor }]} />
        <View style={styles.hero}>
          <CharacterAvatar look={look} mood={mood} size={128} />
        </View>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        {subtitle ? <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}

        <View style={styles.rows}>
          {gain.rows.map((r) => (
            <View key={r.key} style={styles.row}>
              <Text style={[styles.rowLabel, { color: colors.textBody }]}>{r.label}</Text>
              <Text style={[styles.rowAmount, { color: ink }]}>+{r.amount.toLocaleString()}P</Text>
            </View>
          ))}
          <View style={[styles.row, styles.total, { borderTopColor: colors.borderColor }]}>
            <Text style={[styles.totalLabel, { color: colors.textBody }]}>받은 포인트</Text>
            <View style={styles.totalRight}>
              <View style={styles.coin}><Text style={styles.coinText}>P</Text></View>
              <Text style={[styles.totalAmount, { color: ink }]}>{gain.total.toLocaleString()}</Text>
            </View>
          </View>
        </View>

        {levelUp ? (
          <View style={[styles.levelUp, { backgroundColor: isDark ? 'rgba(245,179,1,0.14)' : '#FFF8E1' }]}>
            <Text style={styles.levelUpText}>
              레벨 업! Lv.{levelUp.level} {levelUp.title}
              {unlockedItems.length ? ` · "${unlockedItems.join('", "')}" 받을 수 있어요` : ''}
            </Text>
          </View>
        ) : null}

        <PressableScale onPress={close} containerStyle={styles.btnWrap} style={[styles.btn, { backgroundColor: ink }]}>
          <Text style={[styles.btnText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>확인</Text>
        </PressableScale>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0, 18, 46, 0.5)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 28 },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 6 },
  hero: { alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  sub: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  rows: { marginTop: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowAmount: { fontSize: 14, fontWeight: '900' },
  total: { borderTopWidth: 1, marginTop: 6, paddingTop: 12 },
  totalLabel: { fontSize: 15, fontWeight: '800' },
  totalRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  totalAmount: { fontSize: 20, fontWeight: '900' },
  coin: { width: 20, height: 20, borderRadius: 10, backgroundColor: Gold, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#5A4200', fontSize: 12, fontWeight: '900' },
  levelUp: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginTop: 12 },
  levelUpText: { color: '#7A5A00', fontSize: 13, fontWeight: '800', lineHeight: 19 },
  btnWrap: { marginTop: 18 },
  btn: { height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, fontWeight: '900' },
});
