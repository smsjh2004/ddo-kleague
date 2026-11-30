import React, { useEffect, useRef } from 'react';
import { Animated, Platform } from 'react-native';
import { Motion } from '../../constants/theme';
import { useReduceMotion } from '../../utils/motion';

// Staggered entrance: rise 16px and fade in. Only the first few items of a
// list are delayed so long lists never feel slow.
export default function FadeInUp({ index = 0, delay = 0, distance = 16, style, children }) {
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) { progress.setValue(1); return undefined; }
    const step = Math.min(index, Motion.maxStaggerItems) * Motion.stagger;
    const animation = Animated.spring(progress, {
      toValue: 1,
      delay: delay + step,
      useNativeDriver: Platform.OS !== 'web',
      ...Motion.softSpring,
    });
    animation.start();
    return () => animation.stop();
  }, [reduce]);

  return (
    <Animated.View
      style={[style, {
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
      }]}
    >
      {children}
    </Animated.View>
  );
}
