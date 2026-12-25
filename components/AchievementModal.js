import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import Modal from './ui/AppModal';
import { registerAchievementListener } from '../utils/achievementAlert';
import { Accent, Radius } from '../constants/theme';
import { haptic, useReduceMotion } from '../utils/motion';
import PressableScale from './ui/PressableScale';

// Celebratory unlock popup, mounted once near the app root (separate from
// AppAlertHost's plain confirmation dialog). Queues multiple simultaneous
// unlocks and shows them one at a time. The badge springs in with a ring
// pulse and a success haptic; reduce-motion shows it still.
export default function AchievementModal() {
  const [queue, setQueue] = useState([]);
  const reduce = useReduceMotion();
  const badge = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;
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
      badge.setValue(1); text.setValue(1); ring.setValue(1);
      return undefined;
    }
    badge.setValue(0); text.setValue(0); ring.setValue(0);
    const pulse = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1600, useNativeDriver: true }));
    // The text rises alongside the badge: waiting for the spring to settle
    // left the achievement name unreadable for about a second.
    const entrance = Animated.parallel([
      Animated.spring(badge, { toValue: 1, damping: 9, stiffness: 180, useNativeDriver: true }),
      Animated.timing(text, { toValue: 1, duration: 150, useNativeDriver: true }),
    ]);
    entrance.start();
    pulse.start();
    return () => { entrance.stop(); pulse.stop(); };
  }, [current, reduce]);

  if (!current) return null;
  const dismiss = () => setQueue((prev) => prev.slice(1));

  return (
    <Modal transparent visible animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.badgeArea}>
            {!reduce && (
              <Animated.View
                style={[styles.ring, {
                  opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
                  transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.7] }) }],
                }]}
              />
            )}
            <Animated.View
              style={[styles.badge, {
                transform: [
                  { scale: badge },
                  { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '0deg'] }) },
                ],
              }]}
            >
              <Text style={styles.emoji}>{current.emoji}</Text>
            </Animated.View>
          </View>

          <Animated.View style={{ alignItems: 'center', opacity: text, transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
            <Text style={styles.eyebrow}>새 업적 달성</Text>
            <Text style={styles.label}>{current.label}</Text>
            {current.description ? <Text style={styles.description}>{current.description}</Text> : null}
          </Animated.View>

          <PressableScale onPress={dismiss} containerStyle={styles.buttonWrap} style={styles.button}>
            <Text style={styles.buttonText}>{queue.length > 1 ? '다음' : '확인'}</Text>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: 'rgba(0, 18, 46, 0.6)' },
  card: { width: '100%', maxWidth: 320, borderRadius: Radius.xl, paddingTop: 34, paddingBottom: 20, paddingHorizontal: 22, alignItems: 'center', backgroundColor: '#0B1F45' },
  badgeArea: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  ring: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 3, borderColor: Accent.orange },
  badge: { width: 120, height: 120, borderRadius: 60, backgroundColor: Accent.orange, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 52 },
  eyebrow: { color: '#F5B301', fontSize: 13, fontWeight: '800', marginBottom: 6 },
  label: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', textAlign: 'center' },
  description: { color: '#C7D2E5', fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 8, lineHeight: 19 },
  buttonWrap: { marginTop: 24, alignSelf: 'stretch' },
  button: { height: 52, borderRadius: Radius.md, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#0B1F45', fontSize: 15, fontWeight: '900' },
});
