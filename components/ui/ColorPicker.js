import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { hsvToHex } from '../../utils/colorUtils';

const KNOB = 28;
const HUES = [0, 60, 120, 180, 240, 300, 360];

const clamp = (n) => Math.min(1, Math.max(0, n));

// Reports where the finger is inside the box, 0 to 1 on both axes.
function DragArea({ onMove, style, children, label }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const live = useRef({});
  live.current = { onMove, size };
  const start = useRef({ x: 0, y: 0 });
  const pan = useRef(null);
  if (!pan.current) {
    const move = (x, y) => {
      const { onMove: report, size: box } = live.current;
      if (box.width > 0) report(clamp(x / box.width), clamp(y / box.height));
    };
    const follow = (e, g) => move(
      start.current.x + e.nativeEvent.pageX - g.x0,
      start.current.y + e.nativeEvent.pageY - g.y0,
    );
    pan.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // The page behind must not take the drag over and scroll.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        start.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY };
        move(start.current.x, start.current.y);
      },
      onPanResponderMove: follow,
      // The last bit of a quick drag can arrive only with the release.
      onPanResponderRelease: follow,
    });
  }
  return (
    <View
      {...pan.current.panHandlers}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={style}
      accessible
      accessibilityLabel={label}
    >
      {/* No touches inside, so locationX always counts from this box. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>{size.width > 0 && children(size)}</View>
    </View>
  );
}

const Knob = ({ x, y, color }) => (
  <View style={[styles.knob, { left: x - KNOB / 2, top: y - KNOB / 2, backgroundColor: color }]} />
);

// `value` is { h: 0-360, s: 0-1, v: 0-1 }. It is kept as HSV, not HEX, so the
// hue is not lost when the color passes through grey or black.
export default function ColorPicker({ value, onChange }) {
  const { h, s, v } = value;
  const pure = hsvToHex(h, 1, 1);
  return (
    <View style={styles.wrap}>
      <DragArea style={styles.area} label="밝기와 선명도" onMove={(x, y) => onChange({ h, s: x, v: 1 - y })}>
        {({ width, height }) => (
          <>
            <Svg width={width} height={height}>
              <Defs>
                <LinearGradient id="white" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                </LinearGradient>
                <LinearGradient id="black" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                  <Stop offset="1" stopColor="#000000" stopOpacity="1" />
                </LinearGradient>
              </Defs>
              <Rect width={width} height={height} rx={16} fill={pure} />
              <Rect width={width} height={height} rx={16} fill="url(#white)" />
              <Rect width={width} height={height} rx={16} fill="url(#black)" />
            </Svg>
            <Knob x={s * width} y={(1 - v) * height} color={hsvToHex(h, s, v)} />
          </>
        )}
      </DragArea>
      <DragArea style={styles.hue} label="색조" onMove={(x) => onChange({ h: x * 360, s, v })}>
        {({ width, height }) => (
          <>
            <Svg width={width} height={height}>
              <Defs>
                <LinearGradient id="hue" x1="0" y1="0" x2="1" y2="0">
                  {HUES.map((deg) => <Stop key={deg} offset={String(deg / 360)} stopColor={hsvToHex(deg, 1, 1)} />)}
                </LinearGradient>
              </Defs>
              <Rect y={(height - 16) / 2} width={width} height={16} rx={8} fill="url(#hue)" />
            </Svg>
            <Knob x={(h / 360) * width} y={height / 2} color={pure} />
          </>
        )}
      </DragArea>
    </View>
  );
}

const styles = StyleSheet.create({
  // Clear of the screen edge, where Android takes a drag as Back.
  wrap: { gap: 12, paddingHorizontal: 18 },
  area: { height: 160 },
  hue: { height: 40 },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
  },
});
