import React, { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, View, Pressable, StyleSheet } from 'react-native';
import { useReduceMotion } from '../../utils/motion';

// Swipeable full-width pages. `index` is controlled so buttons can move it too.
export default function Carousel({ pages, renderPage, index, onIndexChange }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const ref = useRef(null);
  const reduce = useReduceMotion();

  useEffect(() => {
    if (size.w) ref.current?.scrollTo({ x: index * size.w, animated: !reduce });
  }, [index, size.w]);

  return (
    <View style={styles.fill} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.w > 0 && (
        <ScrollView
          ref={ref}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.x / size.w);
            if (next !== index) onIndexChange(next);
          }}
        >
          {pages.map((page, i) => (
            <View key={i} style={{ width: size.w, height: size.h }}>
              {renderPage(page, i, i === index)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

// Page dots; the active one stretches into a pill.
export function Dots({ count, index, color, track, onSelect }) {
  return (
    <View style={styles.dots}>
      {Array.from({ length: count }, (_, i) => (
        <Dot key={i} active={i === index} color={color} track={track} onPress={onSelect ? () => onSelect(i) : undefined} label={`${i + 1}번째 페이지`} />
      ))}
    </View>
  );
}

function Dot({ active, color, track, onPress, label }) {
  const reduce = useReduceMotion();
  const width = useRef(new Animated.Value(active ? 22 : 7)).current;
  useEffect(() => {
    if (reduce) { width.setValue(active ? 22 : 7); return; }
    Animated.spring(width, { toValue: active ? 22 : 7, useNativeDriver: false, damping: 16, stiffness: 220 }).start();
  }, [active, reduce]);
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}>
      <Animated.View style={[styles.dot, { width, backgroundColor: active ? color : track }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  dot: { height: 7, borderRadius: 4 },
});
