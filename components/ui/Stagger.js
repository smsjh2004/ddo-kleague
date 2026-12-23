import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from '../../utils/motion';
import FadeInUp from './FadeInUp';

const STEP = 80;
const RISE = 460;
const DISTANCE = 36;
const COUNT = 7; // about one screenful
const HOLD = 100; // the first frames are lost while the list is still being drawn
const TOTAL = HOLD + STEP * (COUNT - 1) + RISE;

const STOPS = [0, 0.15, 0.3, 0.5, 0.75, 1];
const ease = Easing.out(Easing.cubic);

// One native clock for the whole entrance. Separate delays would be JS timers,
// which all fire together when the screen is busy mounting.
export function useStaggerClock(playKey) {
  const reduce = useReduceMotion();
  const clock = useRef(new Animated.Value(reduce ? TOTAL : 0, { useNativeDriver: true })).current;
  useEffect(() => {
    if (reduce) { clock.setValue(TOTAL); return undefined; }
    clock.setValue(0);
    const animation = Animated.timing(clock, { toValue: TOTAL, duration: TOTAL, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [playKey, reduce, clock]);
  return clock;
}

// The first screenful enters one card after another; a later card rises on its
// own when it is scrolled to.
export default function StaggerItem({ clock, index, children }) {
  if (index >= COUNT) return <FadeInUp distance={DISTANCE}>{children}</FadeInUp>;
  const inputRange = STOPS.map((t) => HOLD + index * STEP + t * RISE);
  const during = (from, to) => clock.interpolate({
    inputRange,
    outputRange: STOPS.map((t) => from + (to - from) * ease(t)),
    extrapolate: 'clamp',
  });
  return (
    <Animated.View style={{ opacity: during(0, 1), transform: [{ translateY: during(DISTANCE, 0) }] }}>
      {children}
    </Animated.View>
  );
}
