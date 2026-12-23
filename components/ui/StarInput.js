import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Accent } from '../../constants/theme';
import { haptic, useReduceMotion } from '../../utils/motion';

const SIZE = 36;

// Fills with a small pop, `wait` ms after the tap.
function Star({ on, wait }) {
  const reduce = useReduceMotion();
  const fill = useRef(new Animated.Value(on ? 1 : 0)).current;
  const waitRef = useRef(wait);
  waitRef.current = wait;

  useEffect(() => {
    if (reduce) { fill.setValue(on ? 1 : 0); return undefined; }
    const animation = on
      ? Animated.spring(fill, { toValue: 1, delay: waitRef.current, damping: 9, stiffness: 320, mass: 0.7, useNativeDriver: true })
      : Animated.timing(fill, { toValue: 0, duration: 120, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [on, reduce, fill]);

  return (
    <View>
      <Ionicons name="star-outline" size={SIZE} color={Accent.orange} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fill.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: fill }] }]}>
        <Ionicons name="star" size={SIZE} color={Accent.orange} />
      </Animated.View>
    </View>
  );
}

// Five stars to tap; they fill one after another up to the chosen one.
export default function StarInput({ value, onChange }) {
  const before = useRef(value);
  const from = before.current;
  useEffect(() => { before.current = value; }, [value]);

  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          onPress={() => { haptic.light(); onChange(n); }}
          style={styles.touch}
          accessibilityRole="button"
          accessibilityLabel={`별점 ${n}점`}
          accessibilityState={{ selected: value === n }}
        >
          <Star on={value >= n} wait={Math.max(0, n - from - 1) * 70} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  touch: { padding: 6 },
});
