import { useRef } from 'react';
import { Animated, PanResponder } from 'react-native';

// Swipe-down-to-dismiss gesture for bottom-sheet style modals. `onDismiss` is
// read via a ref so the PanResponder (created once) always calls the latest
// callback, even though it's captured in a single useRef on first render.
export default function useSwipeDismissModal(onDismiss) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const translateY = useRef(new Animated.Value(0)).current;
  const settle = () => Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Only a clear pull down is a drag. A finger never rests quite still, so taking
      // every move would cancel the tap on a button in the header.
      onMoveShouldSetPanResponder: (evt, { dx, dy }) => dy > 8 && dy > Math.abs(dx),
      onPanResponderMove: (evt, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureState.dy > 20 || gestureState.vy > 0.2) {
          onDismissRef.current();
          setTimeout(() => {
            translateY.setValue(0);
          }, 300);
        } else {
          settle();
        }
      },
      onPanResponderTerminate: () => settle(),
    })
  ).current;

  return { translateY, panResponder };
}
