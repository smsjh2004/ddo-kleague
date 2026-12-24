import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PixelRatio, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useReduceMotion } from '../../utils/motion';

const REEL = '0\n1\n2\n3\n4\n5\n6\n7\n8\n9';
const TEXT_KEYS = ['color', 'fontFamily', 'fontSize', 'fontWeight', 'fontVariant', 'letterSpacing'];
// Holds a moment first: a screen that is still mounting would hide the start.
const roll = (t) => (t < 0.12 ? 0 : Easing.out(Easing.cubic)((t - 0.12) / 0.88));
const JUSTIFY = { center: 'center', right: 'flex-end' };

// Numbers below the fold are unseen plain text until RollScroll brings them into view:
// building every reel at once made the analysis tab slow to open.
const Rolling = createContext(true);
const Scroll = createContext(null);

function Digit({ digit, order, height, textStyle }) {
  const reduce = useReduceMotion();
  const position = useRef(new Animated.Value(reduce ? digit : 0)).current;

  useEffect(() => {
    if (reduce) { position.setValue(digit); return undefined; }
    // Digits to the right settle last, like an odometer.
    const animation = Animated.timing(position, {
      toValue: digit,
      duration: 1000 + Math.min(order, 6) * 90,
      easing: roll,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [digit, reduce, order, position]);

  return (
    <View style={{ height, overflow: 'hidden' }}>
      {/* Sets the width; the reel slides over it. */}
      <Text allowFontScaling={false} style={[textStyle, styles.ghost]}>0</Text>
      <Animated.Text
        allowFontScaling={false}
        style={[textStyle, styles.reel, {
          height: height * 10,
          transform: [{ translateY: position.interpolate({ inputRange: [0, 9], outputRange: [0, -9 * height] }) }],
        }]}
      >
        {REEL}
      </Animated.Text>
    </View>
  );
}

// A line of text whose digits roll into place, e.g. "34,000원" or "12승 · 8무".
// Takes a Text style; a changed value rolls on from the old one.
export default function RollingNumber({ children, style }) {
  const text = Array.isArray(children) ? children.join('') : String(children);
  const { textStyle, boxStyle, height } = useMemo(() => {
    const { textAlign, ...flat } = StyleSheet.flatten(style) || {};
    // Whole pixels, or the tenth digit drifts out of its window. Scaled here, so not again by Text.
    const fontSize = (flat.fontSize || 14) * PixelRatio.getFontScale();
    const px = Math.ceil(PixelRatio.getPixelSizeForLayoutSize(fontSize * 1.3));
    // Android rounds a line up to a whole pixel. Asking for exactly px can come back as
    // px + 1, and then a 9 sits nine pixels lower than a 0; a hair less lands on px.
    const lineHeight = (px - 0.05) / PixelRatio.get();
    const own = Object.fromEntries(TEXT_KEYS.filter((k) => flat[k] !== undefined).map((k) => [k, flat[k]]));
    const box = Object.fromEntries(Object.entries(flat).filter(([k]) => !TEXT_KEYS.includes(k) && k !== 'lineHeight'));
    return {
      height: px / PixelRatio.get(),
      textStyle: { ...own, fontSize, lineHeight, fontVariant: ['tabular-nums'], includeFontPadding: false },
      boxStyle: { justifyContent: JUSTIFY[textAlign], ...box },
    };
  }, [style]);

  const reduce = useReduceMotion();
  const active = useContext(Rolling);
  if (!active) {
    return (
      <View style={[styles.row, boxStyle]}>
        <Text allowFontScaling={false} numberOfLines={1} style={[textStyle, styles.words, !reduce && styles.ghost]}>{text}</Text>
      </View>
    );
  }

  const parts = text.match(/\d|\D+/g) || [];
  return (
    <View accessible accessibilityLabel={text} style={[styles.row, boxStyle]}>
      {parts.map((part, i) => {
        // Counted from the right, so 9,000 -> 10,000 keeps its columns.
        const key = parts.length - i;
        return /\d/.test(part)
          ? <Digit key={key} digit={Number(part)} order={i} height={height} textStyle={textStyle} />
          : <Text key={key} allowFontScaling={false} numberOfLines={1} style={[textStyle, styles.words]}>{part}</Text>;
      })}
    </View>
  );
}

// A ScrollView that tells the RollGates in it when they come into view.
export function RollScroll({ children, ...props }) {
  const [view] = useState(() => ({ y: 0, height: 0, gates: new Set() }));
  const check = () => view.gates.forEach((gate) => gate());
  return (
    <ScrollView
      {...props}
      scrollEventThrottle={32}
      onLayout={(e) => { view.height = e.nativeEvent.layout.height; check(); }}
      onScroll={(e) => { view.y = e.nativeEvent.contentOffset.y; check(); }}
    >
      <Scroll.Provider value={view}>{children}</Scroll.Provider>
    </ScrollView>
  );
}

// A direct child of RollScroll; its numbers start rolling once it is seen.
// `first` is on screen from the start and does not wait to be measured.
export function RollGate({ first = false, children }) {
  const view = useContext(Scroll);
  const [seen, setSeen] = useState(first);
  const top = useRef(null);
  const check = () => {
    if (top.current !== null && view.height > 0 && view.y + view.height > top.current + 80) {
      view.gates.delete(check);
      setSeen(true);
    }
  };
  const gate = useRef(check).current;
  useEffect(() => {
    view.gates.add(gate);
    return () => view.gates.delete(gate);
  }, [view, gate]);
  return (
    <View onLayout={(e) => { top.current = e.nativeEvent.layout.y; if (!seen) gate(); }}>
      <Rolling.Provider value={seen}>{children}</Rolling.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  words: { flexShrink: 1 },
  ghost: { opacity: 0 },
  reel: { position: 'absolute', top: 0, left: 0, right: 0, textAlign: 'center' },
});
