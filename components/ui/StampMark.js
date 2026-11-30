import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { useReduceMotion } from '../../utils/motion';

// Bingo stamp: lands large, overshoots, then settles tilted.
export default function StampMark({ color = '#EE3224', label = '직관', delay = 0 }) {
  const reduce = useReduceMotion();
  const p = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) { p.setValue(1); return undefined; }
    const animation = Animated.spring(p, { toValue: 1, delay, damping: 9, stiffness: 220, mass: 0.8, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [reduce]);

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.stamp, {
        borderColor: color,
        opacity: p.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [
          { scale: p.interpolate({ inputRange: [0, 1], outputRange: [2.2, 1] }) },
          { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['-30deg', '-12deg'] }) },
        ],
      }]}
    >
      <Text style={[styles.text, { color }]}>{label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  text: { fontSize: 8.5, fontWeight: '900' },
});
