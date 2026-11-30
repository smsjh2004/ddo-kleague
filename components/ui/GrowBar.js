import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useReduceMotion } from '../../utils/motion';

// Horizontal bar that grows to `ratio` (0-1). Used for win rates and spend splits.
export default function GrowBar({ ratio = 0, color = '#001C48', track = '#E2E8F0', height = 12, delay = 0, style }) {
  const reduce = useReduceMotion();
  const target = Math.max(0, Math.min(1, Number(ratio) || 0));
  const width = useRef(new Animated.Value(reduce ? target : 0)).current;

  useEffect(() => {
    if (reduce) { width.setValue(target); return undefined; }
    const animation = Animated.timing(width, { toValue: target, duration: 800, delay, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [target, reduce]);

  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }, style]}>
      <Animated.View
        style={{
          height,
          borderRadius: height / 2,
          backgroundColor: color,
          width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}
