import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { haptic, useReduceMotion } from '../../utils/motion';

const PAD = 3;

// Pick one of a few: the marker slides to the choice instead of jumping there.
// `colors` is { track, marker, on, off }: `on` is the text over the marker.
export default function Segmented({ options, value, onChange, colors, style }) {
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.key === value));
  const at = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    if (reduce) { at.setValue(index); return undefined; }
    const move = Animated.spring(at, { toValue: index, stiffness: 300, damping: 26, mass: 0.9, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [index, reduce, at]);

  const cell = Math.max(0, (width - PAD * 2) / options.length);

  return (
    <View style={[styles.track, { backgroundColor: colors.track }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityRole="tablist">
      {width > 0 && (
        <Animated.View style={[styles.marker, { width: cell, backgroundColor: colors.marker, transform: [{ translateX: Animated.multiply(at, cell) }] }]} />
      )}
      {options.map(({ key, label, icon }, i) => {
        const selected = key === value;
        // The label changes color as the marker passes, not at the tap.
        const under = at.interpolate({ inputRange: [i - 1, i, i + 1], outputRange: [0, 1, 0], extrapolate: 'clamp' });
        const face = (color) => (
          <>
            {!!icon && <Ionicons name={icon} size={15} color={color} />}
            <Text style={[styles.label, { color }]} numberOfLines={1}>{label}</Text>
          </>
        );
        return (
          <Pressable
            key={key}
            style={styles.option}
            onPress={() => { if (!selected) { haptic.select(); onChange(key); } }}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
          >
            <Animated.View style={[styles.face, { opacity: Animated.subtract(1, under) }]}>{face(colors.off)}</Animated.View>
            <Animated.View style={[styles.face, { opacity: under }]}>{face(colors.on)}</Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', height: 42, borderRadius: 999, padding: PAD },
  marker: { position: 'absolute', top: PAD, bottom: PAD, left: PAD, borderRadius: 999 },
  option: { flex: 1 },
  face: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  label: { fontSize: 13.5, fontWeight: '800' },
});
