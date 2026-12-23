import { useRef } from 'react';
import { Animated, PanResponder, Platform } from 'react-native';
import { useReduceMotion } from '../utils/motion';

const SPRING = { stiffness: 220, damping: 26, mass: 1, useNativeDriver: true };

// The further it is pulled, the less it follows (the curve iOS uses).
const resist = (distance, size) => {
  const pull = Math.abs(distance);
  return Math.sign(distance) * (1 - 1 / ((pull * 0.55) / size + 1)) * size;
};

// Pulling a list past its end stretches it with resistance and lets it spring
// back. iOS lists already do this, so it only acts on Android.
export default function useRubberBand() {
  const reduceMotion = useReduceMotion();
  const on = Platform.OS === 'android' && !reduceMotion;
  const enabled = useRef(on);
  enabled.current = on;

  const pull = useRef(new Animated.Value(0, { useNativeDriver: true })).current;
  const listRef = useRef(null);
  const list = useRef({ y: 0, view: 0, content: 0, time: 0, speed: 0, held: false, paused: false, down: true }).current;
  const atTop = () => list.y <= 0.5;
  const atBottom = () => list.y + list.view >= list.content - 0.5;
  const release = (velocity = 0) => Animated.spring(pull, { ...SPRING, toValue: 0, velocity }).start();

  // The native list claims a drag before JS sees it move. So a touch that starts
  // at an end pauses the list until the direction is known.
  const pause = (paused) => {
    if (list.paused === paused) return;
    list.paused = paused;
    listRef.current?.getNativeScrollRef?.()?.setNativeProps({ scrollEnabled: !paused });
  };

  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, g) => {
      if (!list.paused || Math.abs(g.dx) + Math.abs(g.dy) < 2) return false;
      const outward = (g.dy > 0 && atTop()) || (g.dy < 0 && atBottom());
      if (outward && Math.abs(g.dy) > Math.abs(g.dx)) {
        list.down = g.dy > 0; // the gesture counts from zero again once it is granted
        return true;
      }
      pause(false);
      return false;
    },
    onPanResponderMove: (e, g) => {
      const distance = list.down ? Math.max(0, g.dy) : Math.min(0, g.dy);
      pull.setValue(resist(distance, list.view || 600));
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: () => { pause(false); release(); },
    onPanResponderTerminate: () => { pause(false); release(); },
  })).current;

  const onScroll = (e) => {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    const now = Date.now();
    const wasInside = !atTop() && !atBottom();
    if (now > list.time) list.speed = (contentOffset.y - list.y) / (now - list.time);
    Object.assign(list, { y: contentOffset.y, view: layoutMeasurement.height, content: contentSize.height, time: now });
    // A fling that runs into the end carries on a little, then comes back.
    if (enabled.current && wasInside && !list.held && (atTop() || atBottom())) {
      release(Math.max(-1400, Math.min(1400, -list.speed * 600)));
    }
  };

  return {
    style: { transform: [{ translateY: pull }] },
    panHandlers: {
      ...pan.panHandlers,
      onTouchStart: () => { if (enabled.current && (atTop() || atBottom())) pause(true); },
      onTouchEnd: () => pause(false),
      onTouchCancel: () => pause(false),
    },
    listRef,
    listProps: {
      onScroll,
      scrollEventThrottle: 16,
      overScrollMode: on ? 'never' : 'auto',
      onScrollBeginDrag: () => { list.held = true; },
      onScrollEndDrag: () => { list.held = false; },
      onLayout: (e) => { list.view = e.nativeEvent.layout.height; },
      onContentSizeChange: (w, h) => { list.content = h; },
    },
  };
}
