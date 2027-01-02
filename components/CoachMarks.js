// First-visit coach marks: dims the screen, lights up one part at a time and
// explains it in a speech bubble. Each screen passes its own steps; once the
// last step (or 건너뛰기) is pressed the account remembers the screen and never
// shows it again, on any phone. Without an `id` the guide was asked for: it runs
// every time. `before` and `after` count the steps of the same guide shown by
// another CoachMarks, and onFinish hears whether the fan skipped the rest.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PixelRatio, Platform, View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import Modal from './ui/AppModal';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../constants/Colors';
import { storage } from '../utils/storage';
import { supabase } from '../utils/api';
import { USE_DUMMY_DATA } from '../constants/devFlags';
import { holeFor, bubbleFor } from '../utils/coachMarks';
import { needsGuide, finishGuide } from '../utils/coachSeen';
import { useReduceMotion } from '../utils/motion';

const DIM = 'rgba(8, 14, 28, 0.72)';
const RADIUS = 14;

// Full-screen dim with a rounded hole (even-odd fill).
function dimPath(w, h, hole) {
  const outer = `M0 0H${w}V${h}H0Z`;
  if (!hole) return outer;
  const { x, y, width, height } = hole;
  const r = Math.min(RADIUS, width / 2, height / 2);
  return outer + `M${x + r} ${y}H${x + width - r}A${r} ${r} 0 0 1 ${x + width} ${y + r}V${y + height - r}A${r} ${r} 0 0 1 ${x + width - r} ${y + height}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + height - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}
// Whole device pixels, so the patch over the hole meets the dim without a seam.
function snap(hole) {
  if (!hole) return hole;
  const px = PixelRatio.roundToNearestPixel;
  const x = px(hole.x);
  const y = px(hole.y);
  return { x, y, width: px(hole.x + hole.width) - x, height: px(hole.y + hole.height) - y };
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function fade(value, toValue, duration) {
  return new Promise((resolve) => {
    Animated.timing(value, {
      toValue,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => resolve());
  });
}

function measure(ref) {
  return new Promise((resolve) => {
    const node = ref?.current;
    if (!node?.measureInWindow) return resolve(null);
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

// Wait until the target stops moving, so a step that needs no scrolling does
// not pause for a whole scroll animation.
async function settle(target) {
  await wait(80);
  let last = await measure(target);
  for (let i = 0; i < 10; i += 1) {
    await wait(50);
    const now = await measure(target);
    if (!now || (last && Math.abs(now.y - last.y) < 1 && Math.abs(now.height - last.height) < 1)) return now;
    last = now;
  }
  return last;
}

// Scroll the target into view (near the top of the list) before lighting it up.
async function reveal(step) {
  const scroll = step.scrollRef?.current;
  const node = step.target?.current;
  if (!scroll || !node?.measureLayout) return;
  const inner = scroll.getInnerViewRef?.() || scroll.getInnerViewNode?.();
  if (!inner) return;
  await new Promise((resolve) => {
    node.measureLayout(
      inner,
      (x, y) => { scroll.scrollTo({ y: Math.max(0, y - (step.scrollOffset ?? 140)), animated: true }); resolve(); },
      () => resolve(),
    );
  });
}

export default function CoachMarks({ id, steps, theme = 'light', active = true, delay = 700, before = 0, after = 0, onFinish }) {
  const screen = useWindowDimensions();
  const colors = Colors[theme] || Colors.light;
  const isDark = theme === 'dark';
  const [index, setIndex] = useState(-1);
  const [hole, setHole] = useState(null);
  const [bubbleH, setBubbleH] = useState(0);
  const reduce = useReduceMotion();
  // Opacity of the whole guide, of the patch that closes the hole, and of the
  // bubble with its ring. Only these move between steps: the hole and the
  // bubble change place while they cannot be seen.
  const root = useRef(new Animated.Value(0)).current;
  const cover = useRef(new Animated.Value(1)).current;
  const bubbleIn = useRef(new Animated.Value(0)).current;
  // Taps during a step change are ignored, and closing cancels the change.
  const busy = useRef(false);
  const closed = useRef(false);
  const alive = useRef(true);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;

  useEffect(() => () => { alive.current = false; }, []);

  const ms = (duration) => (reduce ? 0 : duration);

  const show = async (i) => {
    const step = stepsRef.current[i];
    if (!step || busy.current) return;
    busy.current = true;
    const stop = () => !alive.current || closed.current;
    if (i > 0) await Promise.all([fade(bubbleIn, 0, ms(130)), fade(cover, 1, ms(130))]);
    if (stop()) return;
    // A step may change the screen first (switch month, show a sample entry).
    if (step.before && (await step.before())) await wait(300);
    if (stop()) return;
    await reveal(step);
    const rect = await settle(step.target);
    if (stop()) return;
    setHole(snap(holeFor(rect, screen)));
    setBubbleH(0);
    setIndex(i);
  };

  // The bubble's height decides where it goes, so it opens only once measured.
  useEffect(() => {
    if (index < 0 || !bubbleH || !busy.current || closed.current) return;
    fade(root, 1, ms(200));
    fade(cover, 0, ms(220));
    fade(bubbleIn, 1, ms(220));
    busy.current = false;
  }, [index, bubbleH]);

  useEffect(() => {
    if (!active || index >= 0) return undefined;
    let cancelled = false;
    (async () => {
      const [needed] = await Promise.all([!id || (!USE_DUMMY_DATA && supabase && needsGuide(supabase, storage, id).catch(() => false)), wait(delay)]);
      if (!needed) return;
      if (!cancelled && alive.current) show(0);
    })();
    return () => { cancelled = true; };
  }, [active, id]);

  const finish = (skipped) => {
    if (closed.current) return;
    closed.current = true;
    if (id) void finishGuide(supabase, storage, id).catch(() => {});
    // The screen goes back to normal under the dim, then the dim lifts.
    onFinish?.(skipped);
    fade(cover, 1, ms(120));
    fade(bubbleIn, 0, ms(120));
    fade(root, 0, ms(260)).then(() => {
      if (!alive.current) return;
      setIndex(-1);
      setHole(null);
    });
  };

  const next = () => {
    if (busy.current || closed.current) return;
    if (index + 1 >= stepsRef.current.length) finish(false);
    else show(index + 1);
  };

  if (index < 0 || !active) return null;
  const step = steps[index];
  const total = before + steps.length + after;
  const at = before + index;
  const bubble = bubbleFor(hole, screen, bubbleH ? { height: bubbleH } : null);
  const ink = isDark ? '#FFFFFF' : colors.brandNavy;
  const accent = isDark ? '#FF6B5E' : '#F26522';

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => finish(true)}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: root }]}>
        <TouchableOpacity activeOpacity={1} onPress={next} style={StyleSheet.absoluteFill} accessible={false} />
        <Svg pointerEvents="none" width={screen.width} height={screen.height} style={StyleSheet.absoluteFill}>
          <Path d={dimPath(screen.width, screen.height, hole)} fill={DIM} fillRule="evenodd" />
        </Svg>
        {hole ? (
          <>
            <Animated.View pointerEvents="none" style={[styles.cover, { left: hole.x, top: hole.y, width: hole.width, height: hole.height, opacity: cover }]} />
            <Animated.View pointerEvents="none" style={[styles.ring, { left: hole.x - 3, top: hole.y - 3, width: hole.width + 6, height: hole.height + 6, borderColor: accent, opacity: bubbleIn }]} />
          </>
        ) : null}

        <Animated.View
          key={index}
          onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (Math.abs(h - bubbleH) > 2) setBubbleH(h); }}
          style={[styles.bubble, { left: bubble.left, top: bubble.top, width: bubble.width, backgroundColor: colors.bgCard, borderColor: ink, opacity: bubbleIn, transform: [{ translateY: bubbleIn.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}
          accessibilityViewIsModal
          accessibilityLiveRegion="polite"
        >
          {bubble.arrow ? (
            <View
              pointerEvents="none"
              style={[styles.arrow, bubble.arrow === 'up'
                ? { top: -9, borderBottomColor: colors.bgCard, borderTopWidth: 0, borderBottomWidth: 10 }
                : { bottom: -9, borderTopColor: colors.bgCard, borderBottomWidth: 0, borderTopWidth: 10 },
                { left: bubble.arrowX - 9 }]}
            />
          ) : null}
          <View style={styles.headRow}>
            <Text style={[styles.count, { color: accent }]}>{at + 1} / {total}</Text>
            <TouchableOpacity onPress={() => finish(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="안내 건너뛰기">
              <Text style={[styles.skip, { color: colors.textMuted }]}>건너뛰기</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.title, { color: ink }]}>{step.title}</Text>
          {step.body ? <Text style={[styles.body, { color: colors.textBody }]}>{step.body}</Text> : null}
          <View style={styles.footRow}>
            <View style={styles.dots}>
              {Array.from({ length: total }, (_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i === at ? accent : colors.borderColor, width: i === at ? 16 : 6 }]} />
              ))}
            </View>
            <TouchableOpacity onPress={next} style={[styles.nextBtn, { backgroundColor: ink }]} accessibilityRole="button">
              <Text style={[styles.nextText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>{at + 1 < total ? '다음' : id ? '시작하기' : '확인'}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { position: 'absolute', backgroundColor: DIM, borderRadius: RADIUS },
  ring: { position: 'absolute', borderWidth: 3, borderRadius: RADIUS + 3 },
  bubble: { position: 'absolute', borderWidth: 2, borderRadius: 18, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14 },
  arrow: {
    position: 'absolute', width: 0, height: 0,
    borderLeftWidth: 9, borderRightWidth: 9, borderLeftColor: 'transparent', borderRightColor: 'transparent',
    borderTopColor: 'transparent', borderBottomColor: 'transparent',
  },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  count: { fontSize: 13, fontWeight: '900' },
  skip: { fontSize: 13, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 6 },
  body: { fontSize: 14.5, lineHeight: 21, fontWeight: '500' },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { height: 6, borderRadius: 3 },
  nextBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999 },
  nextText: { fontSize: 15, fontWeight: '900' },
});
