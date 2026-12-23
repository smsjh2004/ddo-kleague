import React from 'react';
import { Animated, StyleSheet } from 'react-native';
import FlyingPhoto from './FlyingPhoto';

// A detail screen laid over its list. The list stays mounted underneath, so the
// photo has a place to fly back to and the scroll position survives.
export default function DetailLayer({ transition, children }) {
  return (
    <>
      <Animated.View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { opacity: transition.screen }]}>
        {children}
      </Animated.View>
      <FlyingPhoto {...transition.flying} />
    </>
  );
}
