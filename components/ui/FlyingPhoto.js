import React, { useImperativeHandle, useMemo, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

const CORNERS = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomLeftRadius', 'borderBottomRightRadius'];

// The photo between two crops of itself. Only transforms move, so it runs on
// the native thread: the frame stretches from one box to the other while the
// picture inside is scaled back, which opens the crop without distorting it.
// usePhotoTransition calls show(flight), so only this small piece re-renders.
export default function FlyingPhoto({ ref, layerRef, progress, onReady }) {
  const [flight, setFlight] = useState(null);
  useImperativeHandle(ref, () => ({ show: setFlight }), []);
  return (
    <View ref={layerRef} collapsable={false} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flight && <Copy {...flight} progress={progress} onReady={onReady} />}
    </View>
  );
}

function Copy({ uri, aspect, from, to, radii, targetRadius = 0, progress, onReady }) {
  const { frame, picture, size } = useMemo(() => {
    const between = (a, b) => progress.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
    // The whole picture, as large as it must be to cover the detail's box.
    const width = Math.max(to.width, to.height * aspect);
    const height = width / aspect;
    const scaleX = between(from.width / to.width, 1);
    const scaleY = between(from.height / to.height, 1);
    // Covers both boxes, and so every box in between.
    const zoom = between(Math.max(from.width / width, from.height / height), 1);
    return {
      size: { width, height, left: (to.width - width) / 2, top: (to.height - height) / 2 },
      frame: {
        // The list card rounds only the corners the photo touches.
        ...Object.fromEntries(CORNERS.map((corner) => [corner, between(((radii[corner] || 0) * to.width) / from.width, targetRadius)])),
        transform: [
          { translateX: between(from.x + from.width / 2 - to.x - to.width / 2, 0) },
          { translateY: between(from.y + from.height / 2 - to.y - to.height / 2, 0) },
          { scaleX },
          { scaleY },
        ],
      },
      picture: { transform: [{ scaleX: Animated.divide(zoom, scaleX) }, { scaleY: Animated.divide(zoom, scaleY) }] },
    };
  }, [aspect, from, to, radii, targetRadius, progress]);

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.frame, { left: to.x, top: to.y, width: to.width, height: to.height }, frame]}
    >
      <Animated.Image source={{ uri }} fadeDuration={0} onLoad={onReady} style={[styles.picture, size, picture]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', overflow: 'hidden' },
  picture: { position: 'absolute' },
});
