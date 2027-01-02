import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { haptic, useReduceMotion } from '../../utils/motion';

// The round "직관 완료" stamp. With `slam` it drops from above after `delay` ms
// and calls `onLand` at the moment it hits; otherwise it is simply there.
// With `progress` (0 = up, 1 = landed) the parent moves it.
export default function StampMark({ size = 64, color = '#D92D20', slam = false, delay = 0, progress, onLand, style }) {
  const reduce = useReduceMotion();
  const own = useRef(new Animated.Value(slam && !reduce ? 0 : 1)).current;
  const drop = progress || own;
  const land = useRef(onLand);
  land.current = onLand;

  useEffect(() => {
    if (!slam) return undefined;
    if (reduce) { drop.setValue(1); land.current?.(); return undefined; }
    const animation = Animated.timing(drop, { toValue: 1, duration: 170, delay, easing: Easing.in(Easing.cubic), useNativeDriver: true });
    animation.start(({ finished }) => {
      if (!finished) return;
      haptic.success();
      land.current?.();
    });
    return () => animation.stop();
  }, [slam, reduce, delay, drop]);

  const text = [styles.text, { color, fontSize: size * 0.22, lineHeight: size * 0.26, letterSpacing: size * 0.02 }];
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.ring, style, {
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: size / 32,
        borderColor: color,
        padding: size / 24,
        opacity: drop.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.9, 0.94] }),
        transform: [
          { rotate: '-14deg' },
          { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) },
        ],
      }]}
    >
      <View style={[styles.inner, { borderColor: color, borderRadius: size / 2, borderWidth: size / 64 }]}>
        <Text style={text} allowFontScaling={false}>직관</Text>
        <Text style={text} allowFontScaling={false}>완료</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ring: { position: 'absolute' },
  inner: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '900' },
});
