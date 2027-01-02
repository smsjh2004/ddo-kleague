import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// One shared subscription: every animated component asks the same question.
let reduceMotion = false;
const listeners = new Set();
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((value) => { reduceMotion = !!value; listeners.forEach((fn) => fn(reduceMotion)); })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (value) => {
  reduceMotion = !!value;
  listeners.forEach((fn) => fn(reduceMotion));
});

export function useReduceMotion() {
  const [value, setValue] = useState(reduceMotion);
  useEffect(() => {
    listeners.add(setValue);
    setValue(reduceMotion);
    return () => listeners.delete(setValue);
  }, []);
  return value;
}

// Haptics never block or throw: unsupported devices and web just skip them.
export const haptic = {
  light: () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); },
  hit: () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); },
  success: () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); },
  select: () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); },
};
