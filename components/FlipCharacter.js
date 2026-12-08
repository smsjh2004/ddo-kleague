import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import CharacterAvatar from './CharacterAvatar';
import { characterBackSvg, hasBackView, jerseyBackSvg } from '../utils/characterArt';

let counter = 0;

// The character that turns around to show the shirt back (name and number).
// Tap to turn. `showBack` turns it around from outside (while the marking is
// being typed) and wins over the tap. Animals without a back drawing just
// stay facing front.
export default function FlipCharacter({ look, mood = 'idle', rain = false, size = 120, showBack = false, onTurn }) {
  const idRef = useRef(null);
  if (idRef.current === null) idRef.current = `fb${++counter}`;
  const canTurn = hasBackView(look?.animal);
  const [tapped, setTapped] = useState(false);
  const wantBack = canTurn && (showBack || tapped);
  const [shown, setShown] = useState(wantBack); // side on screen now
  const turn = useRef(new Animated.Value(1)).current; // horizontal squash
  const hop = useRef(new Animated.Value(0)).current;

  // Typing ends: face front again next time, whatever was tapped before.
  useEffect(() => { if (!showBack) setTapped(false); }, [showBack]);

  useEffect(() => {
    const settle = () => Animated.parallel([
      Animated.spring(turn, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }),
      Animated.spring(hop, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
    // Turned back before the first half finished: just open up again.
    if (wantBack === shown) { settle(); return undefined; }
    let done = false;
    Animated.parallel([
      Animated.timing(turn, { toValue: 0, duration: 130, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(hop, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => {
      if (done) return;
      setShown(wantBack);
      settle();
    });
    return () => { done = true; };
  }, [wantBack]);

  const backXml = useMemo(
    () => (canTurn ? characterBackSvg({ ...look, mood, idPrefix: idRef.current }) : null),
    [look, mood, canTurn]
  );

  const height = size * 1.11;
  const face = shown && backXml ? (
    <View style={{ width: size, height, borderRadius: 16, overflow: 'hidden' }}>
      <SvgXml xml={backXml} width="100%" height="100%" />
    </View>
  ) : (
    <CharacterAvatar look={look} mood={mood} rain={rain} size={size} />
  );

  const marking = look?.marking;
  const backLabel = [marking?.name, marking?.number].filter(Boolean).join(' ');
  return (
    <Pressable
      disabled={!canTurn}
      onPress={() => { setTapped((t) => !t); onTurn?.(); }}
      accessibilityRole={canTurn ? 'button' : 'image'}
      accessibilityLabel={shown ? `내 캐릭터 뒷모습${backLabel ? `, 마킹 ${backLabel}` : ''}` : '내 캐릭터'}
      accessibilityHint={canTurn ? '누르면 돌아서 유니폼 뒷면을 보여줘요' : undefined}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.08] }) },
            { scaleX: turn },
          ],
        }}
      >
        {face}
      </Animated.View>
    </Pressable>
  );
}

// Small still back view for the marking editor; falls back to the shirt alone.
export function BackPreview({ look, size = 72 }) {
  const idRef = useRef(null);
  if (idRef.current === null) idRef.current = `bp${++counter}`;
  const animal = useMemo(() => characterBackSvg({ ...look, idPrefix: idRef.current }), [look]);
  const shirt = useMemo(() => (animal ? null : jerseyBackSvg(look?.jersey, look?.marking, idRef.current)), [animal, look]);
  return (
    <View style={animal ? { width: size, height: size * 1.11 } : { width: size * 0.9, height: size * 0.95 }}>
      <SvgXml xml={animal || shirt} width="100%" height="100%" />
    </View>
  );
}
