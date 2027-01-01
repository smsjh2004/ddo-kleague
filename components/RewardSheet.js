import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Animated, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Modal from './ui/AppModal';
import CharacterAvatar from './CharacterAvatar';
import PressableScale from './ui/PressableScale';
import { Gold, Popup, Radius } from '../constants/theme';
import { Colors } from '../constants/Colors';
import { haptic, useReduceMotion } from '../utils/motion';

// Points sheet for new goods and watched ads. Mounted once at the app root; the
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
  const insets = useSafeAreaInsets();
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
    const a = Animated.spring(rise, { toValue: 1, damping: 22, stiffness: 200, overshootClamping: true, useNativeDriver: true });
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
  const { gain, look, mood, title, subtitle } = reward;
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close}>
      <Pressable style={styles.dim} onPress={close} accessibilityLabel="닫기" />
      <Animated.View
        style={[styles.sheet, { backgroundColor: colors.bgCard, paddingBottom: 20 + insets.bottom },
          { transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [460, 0] }) }] }]}
        accessibilityViewIsModal
      >
        <View style={[styles.stage, { backgroundColor: isDark ? '#3A3013' : '#FFF1C2' }]}>
          <CharacterAvatar look={{ ...look, bg: null }} mood={mood} size={170} />
        </View>
        <View style={styles.total} accessible accessibilityLabel={`${gain.total.toLocaleString()}포인트를 받았어요`}>
          <View style={styles.coin}><Text style={styles.coinText}>P</Text></View>
          <Text style={[styles.amount, { color: ink }]}>+{gain.total.toLocaleString()}P</Text>
        </View>
        {title ? <Text style={[styles.title, { color: colors.textBody }]}>{title}</Text> : null}
        {subtitle ? <Text style={[styles.sub, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text> : null}

        {gain.rows.length > 1 && (
          <View style={[styles.rows, { borderTopColor: colors.borderColor }]}>
            {gain.rows.map((r) => (
              <View key={r.key} style={styles.row}>
                <Text style={[styles.rowLabel, { color: colors.textBody }]}>{r.label}</Text>
                <Text style={[styles.rowAmount, { color: ink }]}>+{r.amount.toLocaleString()}P</Text>
              </View>
            ))}
          </View>
        )}

        <PressableScale onPress={close} containerStyle={styles.btnWrap} style={[styles.btn, { backgroundColor: ink }]}>
          <Text style={[styles.btnText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>확인</Text>
        </PressableScale>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: Popup.dim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, boxShadow: Popup.sheet },
  stage: { height: 184, marginHorizontal: -20, paddingTop: 14, alignItems: 'center', overflow: 'hidden', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 20 },
  coin: { width: 30, height: 30, borderRadius: 15, backgroundColor: Gold, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#5A4200', fontSize: 18, lineHeight: 22, fontWeight: '900' },
  amount: { fontSize: 34, lineHeight: 42, fontWeight: '900' },
  title: { fontSize: 16, lineHeight: 23, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  sub: { fontSize: 14, lineHeight: 20, fontWeight: '500', textAlign: 'center', marginTop: 2 },
  rows: { marginTop: 18, paddingTop: 10, borderTopWidth: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  rowLabel: { fontSize: 14, fontWeight: '600' },
  rowAmount: { fontSize: 14, fontWeight: '800' },
  btnWrap: { marginTop: 22 },
  btn: { minHeight: 50, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15.5, fontWeight: '800' },
});
