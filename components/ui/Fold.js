import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../utils/motion';

// Opens and closes a section by its real height, so the page under it slides
// along. While open the height is left alone and the content can grow freely.
export default function Fold({ open, children }) {
  const reduce = useReduceMotion();
  const [phase, setPhase] = useState(open ? 'open' : 'closed'); // closed, moving, open
  const [height, setHeight] = useState(0);
  const amount = useRef(new Animated.Value(open ? 1 : 0)).current;
  const wasOpen = useRef(open);

  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    setPhase('moving');
  }, [open]);

  useEffect(() => {
    if (phase !== 'moving' || !height) return undefined;
    // Height is a layout value, which the native driver cannot move.
    const move = Animated.timing(amount, { toValue: open ? 1 : 0, duration: reduce ? 0 : 260, easing: Easing.inOut(Easing.cubic), useNativeDriver: false });
    move.start(({ finished }) => { if (finished) setPhase(open ? 'open' : 'closed'); });
    return () => move.stop();
  }, [phase, open, height, reduce, amount]);

  if (phase === 'closed' && !open) return null;
  return (
    <Animated.View
      style={phase === 'open' ? null : { overflow: 'hidden', opacity: amount, height: amount.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }}
    >
      {/* Out of the flow while moving, or the shrinking box would squeeze what is measured. */}
      <View style={phase === 'open' ? null : styles.free} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  free: { position: 'absolute', top: 0, left: 0, right: 0 },
});
