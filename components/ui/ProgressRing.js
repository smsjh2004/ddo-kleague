import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useReduceMotion } from '../../utils/motion';
import RollingNumber from './RollingNumber';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Ring that fills to `value` (0-100) when it first appears.
export default function ProgressRing({ value = 0, size = 116, stroke = 12, color = '#FF8A4C', track = '#24324F', label, labelColor = '#F1F5F9' }) {
  const reduce = useReduceMotion();
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const target = Math.max(0, Math.min(100, Number(value) || 0));
  const progress = useRef(new Animated.Value(reduce ? target : 0)).current;

  useEffect(() => {
    if (reduce) { progress.setValue(target); return undefined; }
    const animation = Animated.timing(progress, { toValue: target, duration: 900, delay: 150, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [target, reduce]);

  const offset = progress.interpolate({ inputRange: [0, 100], outputRange: [circumference, 0] });

  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={label}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={styles.center}>
          <RollingNumber style={[styles.text, { color: labelColor }]}>{label}</RollingNumber>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 22, fontWeight: '900' },
});
