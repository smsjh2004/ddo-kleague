import React, { useRef } from 'react';
import { Animated, Pressable, Platform } from 'react-native';
import { Motion } from '../../constants/theme';
import { haptic, useReduceMotion } from '../../utils/motion';

// Press feedback from the motion guide: shrink to 0.96, spring back, light haptic.
export default function PressableScale({
  children,
  style,
  containerStyle,
  onPress,
  onLongPress,
  disabled,
  hapticOnPress = true,
  scaleTo = Motion.press.scale,
  accessibilityRole = 'button',
  ...rest
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduce = useReduceMotion();
  const useNative = Platform.OS !== 'web';

  const animate = (to) => {
    if (reduce) return;
    Animated.spring(scale, { toValue: to, useNativeDriver: useNative, ...Motion.spring }).start();
  };

  return (
    <Pressable
      onPressIn={() => animate(scaleTo)}
      onPressOut={() => animate(1)}
      onPress={(event) => {
        if (hapticOnPress) haptic.light();
        onPress?.(event);
      }}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      style={containerStyle}
      {...rest}
    >
      <Animated.View style={[style, { transform: [{ scale }] }, disabled && { opacity: 0.5 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
