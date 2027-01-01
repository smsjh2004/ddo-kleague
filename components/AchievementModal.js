import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Modal from './ui/AppModal';
import { registerAchievementListener } from '../utils/achievementAlert';
import { Colors } from '../constants/Colors';
import { Popup, Radius } from '../constants/theme';
import { haptic, useReduceMotion } from '../utils/motion';
import PressableScale from './ui/PressableScale';

// Celebratory unlock popup, mounted once near the app root (separate from
// AppAlertHost's plain confirmation dialog). Queues multiple simultaneous
// unlocks and shows them one at a time. The medal springs in with a success
// haptic; reduce-motion shows it still.
export default function AchievementModal({ theme = 'light' }) {
  const [queue, setQueue] = useState([]);
  const reduce = useReduceMotion();
  const badge = useRef(new Animated.Value(0)).current;
  const text = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    registerAchievementListener((achievements) => {
      setQueue((prev) => [...prev, ...achievements]);
    });
    return () => registerAchievementListener(null);
  }, []);

  const current = queue[0];

  useEffect(() => {
    if (!current) return undefined;
    haptic.success();
    if (reduce) {
      badge.setValue(1); text.setValue(1);
      return undefined;
    }
    badge.setValue(0); text.setValue(0);
    // The text rises alongside the badge: waiting for the spring to settle
    // left the achievement name unreadable for about a second.
    const entrance = Animated.parallel([
      Animated.spring(badge, { toValue: 1, damping: 9, stiffness: 180, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]);
    entrance.start();
    return () => entrance.stop();
  }, [current, reduce]);

  if (!current) return null;
  const dismiss = () => setQueue((prev) => prev.slice(1));

  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.bgCard }]} accessibilityViewIsModal>
          <Animated.View
            style={[styles.medal, { boxShadow: isDark ? MEDAL_SHADOW_DARK : MEDAL_SHADOW }, {
              transform: [
                { scale: badge },
                { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) },
              ],
            }]}
          >
            <Medal />
            <Text style={styles.emoji}>{current.emoji}</Text>
          </Animated.View>

          <Animated.View style={{ alignItems: 'center', opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            <Text style={[styles.label, { color: ink }]} accessibilityRole="header">{current.label}</Text>
            <Text style={[styles.description, { color: isDark ? colors.textMuted : '#475467' }]}>{current.description || '새 업적을 달성했어요'}</Text>
          </Animated.View>

          <PressableScale onPress={dismiss} containerStyle={styles.buttonWrap} style={[styles.button, { backgroundColor: ink }]}>
            <Text style={[styles.buttonText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>{queue.length > 1 ? '다음' : '확인'}</Text>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}

const MEDAL = 104;
const MEDAL_SHADOW = '0 14px 22px -6px rgba(122, 82, 0, 0.45), 0 3px 6px rgba(122, 82, 0, 0.25)';
const MEDAL_SHADOW_DARK = '0 14px 22px -6px rgba(0, 0, 0, 0.7), 0 3px 6px rgba(0, 0, 0, 0.4)';

// A gold coin lit from above: bright rim on top, and a face pressed in, so its
// upper edge is in shade and its lower edge catches the light.
function Medal() {
  return (
    <Svg width={MEDAL} height={MEDAL} viewBox="0 0 104 104" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="medalRim" x1="0.3" y1="0" x2="0.7" y2="1">
          <Stop offset="0" stopColor="#FFDD70" />
          <Stop offset="0.55" stopColor="#F5B301" />
          <Stop offset="1" stopColor="#D69600" />
        </LinearGradient>
        <LinearGradient id="medalEdge" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#C48A00" />
          <Stop offset="0.5" stopColor="#F0B000" />
          <Stop offset="1" stopColor="#FFE799" />
        </LinearGradient>
        <LinearGradient id="medalFace" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#EDB10F" />
          <Stop offset="0.22" stopColor="#FFC928" />
          <Stop offset="1" stopColor="#FFD24A" />
        </LinearGradient>
      </Defs>
      <Circle cx="52" cy="52" r="52" fill="url(#medalRim)" />
      <Circle cx="52" cy="52" r="44" fill="url(#medalEdge)" />
      <Circle cx="52" cy="52" r="42.5" fill="url(#medalFace)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: Popup.dim },
  card: { width: '100%', maxWidth: 340, borderRadius: Radius.sheet, paddingTop: 34, paddingBottom: 20, paddingHorizontal: 20, alignItems: 'center', boxShadow: Popup.card },
  medal: { width: MEDAL, height: MEDAL, borderRadius: MEDAL / 2, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  emoji: { fontSize: 44, textShadowColor: 'rgba(90, 60, 0, 0.35)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 4 },
  label: { fontSize: 24, lineHeight: 32, fontWeight: '900', textAlign: 'center' },
  description: { fontSize: 14.5, lineHeight: 22, fontWeight: '500', textAlign: 'center', marginTop: 6 },
  buttonWrap: { marginTop: 22, alignSelf: 'stretch' },
  button: { minHeight: 50, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15.5, fontWeight: '800' },
});
