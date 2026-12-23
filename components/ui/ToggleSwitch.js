import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { haptic, useReduceMotion } from '../../utils/motion';

const WIDTH = 54;
const HEIGHT = 32;
const PAD = 3;
const KNOB = HEIGHT - PAD * 2;
const TRAVEL = WIDTH - KNOB - PAD * 2;
const STRETCH = 0.22; // how much wider the knob gets under the finger

// On/off switch. The knob widens under the finger, toward the side it will go
// to, then springs across while the color fades in behind it.
export default function ToggleSwitch({ value, onChange, color, track, accessibilityLabel }) {
  const reduce = useReduceMotion();
  const on = useRef(new Animated.Value(value ? 1 : 0)).current;
  const press = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const toValue = value ? 1 : 0;
    if (reduce) { on.setValue(toValue); return undefined; }
    const move = Animated.spring(on, { toValue, stiffness: 320, damping: 22, mass: 0.9, useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [value, reduce, on]);

  const squeeze = (toValue) => {
    if (!reduce) Animated.spring(press, { toValue, stiffness: 420, damping: 26, mass: 0.7, useNativeDriver: true }).start();
  };

  // Half the extra width, so the edge resting on the track stays where it is.
  const lean = Animated.multiply(press, on.interpolate({ inputRange: [0, 1], outputRange: [1, -1] }));
  const translateX = Animated.add(
    on.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] }),
    Animated.multiply(lean, (KNOB * STRETCH) / 2),
  );

  return (
    <Pressable
      onPress={() => { haptic.light(); onChange(!value); }}
      onPressIn={() => squeeze(1)}
      onPressOut={() => squeeze(0)}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.track, { backgroundColor: track }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: on.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]} />
        <Animated.View
          style={[styles.knob, { transform: [{ translateX }, { scaleX: press.interpolate({ inputRange: [0, 1], outputRange: [1, 1 + STRETCH] }) }] }]}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: WIDTH, height: HEIGHT, borderRadius: HEIGHT / 2, padding: PAD, overflow: 'hidden' },
  knob: { width: KNOB, height: KNOB, borderRadius: KNOB / 2, backgroundColor: '#FFFFFF', elevation: 2, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
});
