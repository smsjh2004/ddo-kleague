import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useReduceMotion } from '../utils/motion';

const OPEN_MS = 380;
const CLOSE_MS = 300;
// Decelerates into place, so the photo lands rather than stops.
const GLIDE = Easing.bezier(0.2, 0, 0, 1);

const measure = (node) => new Promise((resolve) => {
  if (!node?.measureInWindow) { resolve(null); return; }
  node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null));
});

// Opens a detail (a Modal, or a DetailLayer over the list) by growing the list
// photo into the detail photo, and shrinks it back on close. The photo that
// moves is a third copy (FlyingPhoto) drawn above both; the two real ones are
// hidden while it is in the air. Without a photo to fly it is a plain fade.
//
// Nothing here is React state: re-rendering the whole list screen takes longer
// than the animation, so photos are hidden through native-driven values.
const nativeValue = (value) => new Animated.Value(value, { useNativeDriver: true });

export default function usePhotoTransition({ onClosed }) {
  const reduceMotion = useReduceMotion();
  const thumbs = useRef(new Map()).current;
  const thumbOpacity = useRef(new Map()).current;
  const aspects = useRef(new Map()).current;
  const targetRef = useRef(null);
  const screen = useRef(nativeValue(0)).current; // detail screen opacity
  const progress = useRef(nativeValue(0)).current; // 0 = in the list, 1 = in the detail
  const target = useRef(nativeValue(1)).current; // the detail's own photo
  const overlay = useRef(nativeValue(1)).current; // badges on top of it
  const copyRef = useRef(null);
  const layerRef = useRef(null); // what the copy is positioned in

  const phase = useRef('closed'); // closed, opening, open, closing
  const flight = useRef(null); // { id, uri, aspect, from, to, radii, targetRadius }
  const started = useRef(false);
  const page = useRef(0); // which photo of the detail is showing
  const targetLoaded = useRef(false);
  const landed = useRef(false);
  const rescue = useRef(null);
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  useEffect(() => () => clearTimeout(rescue.current), []);

  const thumbValue = (id) => {
    if (!thumbOpacity.has(id)) thumbOpacity.set(id, nativeValue(1));
    return thumbOpacity.get(id);
  };

  // Boxes are measured in the window; the copy lives in a layer that may not start at its corner.
  const putFlight = (next, layer) => {
    flight.current = next;
    const local = (box) => ({ ...box, x: box.x - (layer?.x || 0), y: box.y - (layer?.y || 0) });
    copyRef.current?.show({ ...next, from: local(next.from), to: local(next.to) });
  };

  const endFlight = () => {
    if (flight.current) thumbValue(flight.current.id).setValue(1);
    started.current = false;
    flight.current = null;
    target.setValue(1);
    copyRef.current?.show(null);
  };

  const fadeScreen = (toValue, duration, done) => {
    Animated.timing(screen, { toValue, duration, easing: Easing.out(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => { if (finished) done?.(); });
  };

  const finishClose = () => {
    // The list photo comes back one frame before the window goes, so there is no gap.
    if (flight.current) thumbValue(flight.current.id).setValue(1);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      phase.current = 'closed';
      started.current = false;
      flight.current = null;
      onClosedRef.current();
    }));
  };

  // The copy is removed only when the photo under it is ready to be seen.
  const settleOpen = () => {
    if (phase.current !== 'opening' || !landed.current || !targetLoaded.current) return;
    phase.current = 'open';
    endFlight();
    Animated.timing(overlay, { toValue: 1, duration: 160, useNativeDriver: true }).start();
  };

  const openPlain = () => {
    phase.current = 'open';
    endFlight();
    overlay.setValue(1);
    fadeScreen(1, 200);
  };

  const closePlain = () => {
    phase.current = 'closing';
    clearTimeout(rescue.current);
    fadeScreen(0, 180, finishClose);
  };

  // Whatever goes wrong, the detail must still appear.
  const rescueIn = (ms) => {
    clearTimeout(rescue.current);
    rescue.current = setTimeout(() => { if (phase.current === 'opening' && !started.current) openPlain(); }, ms);
  };

  const flyTo = (toValue, duration, done) => {
    Animated.timing(progress, { toValue, duration, easing: GLIDE, useNativeDriver: true })
      .start(({ finished }) => { if (finished) done(); });
  };

  // `show` puts the detail on screen; it runs once the list photo is measured.
  const open = async ({ id, uri, radii, targetRadius }, show) => {
    // 'open' while the list can be tapped: the owner removed the detail itself (deleted, blocked).
    if (phase.current === 'opening' || phase.current === 'closing') return;
    phase.current = 'opening';
    page.current = 0;
    landed.current = false;
    targetLoaded.current = false;
    screen.setValue(0);
    progress.setValue(0);
    const aspect = aspects.get(id);
    const from = uri && aspect && !reduceMotion ? await measure(thumbs.get(id)) : null;
    if (!from) { show(); openPlain(); return; }
    overlay.setValue(0);
    target.setValue(0);
    flight.current = { id, uri, aspect, from, to: null, radii, targetRadius };
    show();
    rescueIn(2500);
  };

  const onTargetLayout = () => {
    if (phase.current !== 'opening' || !flight.current || started.current) return;
    // Counted from here, not from the tap: a slow phone builds the screen late.
    rescueIn(1200);
    Promise.all([measure(targetRef.current), measure(layerRef.current)]).then(([to, layer]) => {
      if (to && phase.current === 'opening' && flight.current && !started.current) putFlight({ ...flight.current, to }, layer);
    });
  };

  // The copy is drawn exactly over the photo it replaces: hide that one and go.
  const onCopyReady = () => {
    if (started.current || !flight.current) return;
    clearTimeout(rescue.current);
    started.current = true;
    thumbValue(flight.current.id).setValue(0);
    target.setValue(0);
    if (phase.current === 'opening') {
      fadeScreen(1, OPEN_MS * 0.6);
      flyTo(1, OPEN_MS, () => { landed.current = true; settleOpen(); });
      // A slow photo must not hold the screen back.
      rescue.current = setTimeout(() => { targetLoaded.current = true; settleOpen(); }, 1500);
    } else if (phase.current === 'closing') {
      fadeScreen(0, CLOSE_MS * 0.8);
      flyTo(0, CLOSE_MS, finishClose);
    }
  };

  // `photo` is the list's photo; null for a plain fade.
  const close = async (photo) => {
    if (phase.current === 'closing' || phase.current === 'closed') return;
    if (phase.current === 'opening') {
      if (!started.current) { closePlain(); return; }
      phase.current = 'closing';
      clearTimeout(rescue.current);
      fadeScreen(0, CLOSE_MS * 0.8);
      flyTo(0, CLOSE_MS, finishClose);
      return;
    }
    phase.current = 'closing';
    // Another photo of the detail is not the one in the list.
    const aspect = photo && page.current === 0 && aspects.get(photo.id);
    if (!aspect || reduceMotion) { closePlain(); return; }
    const [from, to, layer] = await Promise.all([measure(thumbs.get(photo.id)), measure(targetRef.current), measure(layerRef.current)]);
    // Scrolled mostly away: nothing left on screen to shrink.
    if (!from || !to || to.y + to.height < to.height * 0.35) { closePlain(); return; }
    progress.setValue(1);
    overlay.setValue(0);
    putFlight({ ...photo, aspect, from, to }, layer);
    rescue.current = setTimeout(() => { if (!started.current) closePlain(); }, 300);
  };

  const onTargetLoad = () => { targetLoaded.current = true; settleOpen(); };

  return {
    open,
    close,
    screen,
    target,
    overlay,
    targetRef,
    onTargetLayout,
    onTargetLoad,
    setPage: (index) => { page.current = index; },
    // Spread on a detail photo that is a single Animated.Image.
    targetProps: { ref: targetRef, onLayout: onTargetLayout, onLoad: onTargetLoad, fadeDuration: 0 },
    // Spread on the list photo, an Animated.Image.
    thumbProps: (id) => ({
      ref: (node) => { if (node) thumbs.set(id, node); else thumbs.delete(id); },
      onLoad: (e) => {
        const { width, height } = e.nativeEvent.source || {};
        if (width && height) aspects.set(id, width / height);
      },
    }),
    thumbOpacity: thumbValue,
    flying: { ref: copyRef, layerRef, progress, onReady: onCopyReady },
  };
}
