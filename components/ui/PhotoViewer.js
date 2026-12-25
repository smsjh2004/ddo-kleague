import React, { useRef, useState } from 'react';
import { Animated, PanResponder, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from './AppModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

const MAX_ZOOM = 4;
const TAP_ZOOM = 2.5;
const DOUBLE_TAP_MS = 300;

const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));
const spread = ([a, b]) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

// One photo: pinch or double-tap to zoom, drag to look around while zoomed.
function ZoomPhoto({ uri, width, height, label, onZoom }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pan = useRef(new Animated.ValueXY()).current;
  const now = useRef({ scale: 1, x: 0, y: 0 }).current;
  const from = useRef({ scale: 1, x: 0, y: 0, dx: 0, dy: 0, spread: 0 }).current;
  const touch = useRef({ lastTap: 0, pinched: false }).current;
  const live = useRef({});
  live.current = { width, height, onZoom };

  const put = (zoom, x, y, animated) => {
    const box = live.current;
    now.scale = Math.max(1, Math.min(MAX_ZOOM, zoom));
    now.x = clamp(x, (box.width * (now.scale - 1)) / 2);
    now.y = clamp(y, (box.height * (now.scale - 1)) / 2);
    if (!animated) { scale.setValue(now.scale); pan.setValue({ x: now.x, y: now.y }); return; }
    Animated.parallel([
      Animated.timing(scale, { toValue: now.scale, duration: 200, useNativeDriver: false }),
      Animated.timing(pan, { toValue: { x: now.x, y: now.y }, duration: 200, useNativeDriver: false }),
    ]).start();
  };
  // A finger was added or lifted: go on from here instead of jumping.
  const restart = (touches, g) => Object.assign(from, now, { dx: g.dx, dy: g.dy, spread: touches.length > 1 ? spread(touches) : 0 });

  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    // At normal size a sideways drag belongs to the pager. It is off while zoomed.
    onShouldBlockNativeResponder: () => false,
    onPanResponderTerminationRequest: () => now.scale === 1,
    onPanResponderGrant: (e, g) => { touch.pinched = false; restart(e.nativeEvent.touches, g); },
    onPanResponderMove: (e, g) => {
      const { touches } = e.nativeEvent;
      const pinching = touches.length > 1;
      if (pinching !== from.spread > 0) restart(touches, g);
      if (pinching && !touch.pinched) { touch.pinched = true; live.current.onZoom(true); }
      if (!pinching && now.scale === 1) return;
      put(pinching ? (from.scale * spread(touches)) / from.spread : now.scale, from.x + g.dx - from.dx, from.y + g.dy - from.dy);
    },
    onPanResponderRelease: (e, g) => {
      const tapped = !touch.pinched && Math.abs(g.dx) + Math.abs(g.dy) < 10;
      const double = tapped && Date.now() - touch.lastTap < DOUBLE_TAP_MS;
      touch.lastTap = tapped && !double ? Date.now() : 0;
      if (double) {
        const box = live.current;
        const { pageX, pageY } = e.nativeEvent;
        // The tapped spot stays under the finger.
        if (now.scale > 1) put(1, 0, 0, true);
        else put(TAP_ZOOM, (box.width / 2 - pageX) * (TAP_ZOOM - 1), (box.height / 2 - pageY) * (TAP_ZOOM - 1), true);
      }
      live.current.onZoom(now.scale > 1);
    },
    onPanResponderTerminate: () => live.current.onZoom(now.scale > 1),
  })).current;

  return (
    <View
      style={{ width, height, overflow: 'hidden' }}
      // A second finger is a pinch: stop the pager before it takes the touch.
      onTouchStart={(e) => { if (e.nativeEvent.touches.length > 1) onZoom(true); }}
      {...responder.panHandlers}
    >
      <Animated.Image
        source={{ uri }}
        resizeMode="contain"
        accessibilityLabel={label}
        style={{ width, height, transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale }] }}
      />
    </View>
  );
}

// Photos on the whole screen, uncropped. `index` is the photo to start on; null keeps it closed.
export default function PhotoViewer({ photos, index, onClose }) {
  return (
    <Modal visible={index !== null} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {index !== null && <Pages photos={photos} start={index} onClose={onClose} />}
    </Modal>
  );
}

function Pages({ photos, start, onClose }) {
  const insets = useSafeAreaInsets();
  // Measured first, so the photo does not shift as it appears. `offset` lives here because
  // a new object on each render would send the pager back to the first photo.
  const [box, setBox] = useState(null);
  const [page, setPage] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const onLayout = (e) => {
    const { width, height } = e.nativeEvent.layout;
    setBox({ width, height, offset: { x: page * width, y: 0 } });
  };

  return (
    <View style={styles.screen} accessibilityViewIsModal onLayout={onLayout}>
      <StatusBar barStyle="light-content" />
      {box && <ScrollView
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        showsHorizontalScrollIndicator={false}
        contentOffset={box.offset}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / box.width))}
      >
        {photos.map((uri, i) => (
          <ZoomPhoto key={i} uri={uri} width={box.width} height={box.height} label={`사진 ${i + 1}/${photos.length}`} onZoom={setZoomed} />
        ))}
      </ScrollView>}
      {photos.length > 1 && <Text style={[styles.count, { top: insets.top + 18 }]}>{page + 1}/{photos.length}</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={[styles.close, { top: insets.top + 4 }]} activeOpacity={0.7}>
        <Ionicons name="close" size={26} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  count: { position: 'absolute', alignSelf: 'center', color: '#FFFFFF', fontSize: 14, lineHeight: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  close: { position: 'absolute', right: 8, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
});
