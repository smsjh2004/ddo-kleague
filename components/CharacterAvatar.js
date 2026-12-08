import React, { useMemo, useRef } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { characterSvg } from '../utils/characterArt';

// Each drawing needs its own clipPath ids, or two avatars on one screen
// would share (and break) each other's jersey clip.
let counter = 0;

export default function CharacterAvatar({ look, mood = 'idle', rain = false, size = 120, style }) {
  const idRef = useRef(null);
  if (idRef.current === null) idRef.current = `av${++counter}`;
  const xml = useMemo(
    () => characterSvg({ ...look, mood, rain, idPrefix: idRef.current }),
    [look, mood, rain]
  );
  // viewBox is 200 x 222
  return (
    <View style={[{ width: size, height: size * 1.11, borderRadius: 16, overflow: 'hidden' }, style]} accessibilityRole="image" accessibilityLabel="내 캐릭터">
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
}

export function SvgIcon({ xml, size = 48, style }) {
  return (
    <View style={[{ width: size, height: size }, style]}>
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
}
