import React, { useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Modal from './AppModal';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import { useReduceMotion } from '../../utils/motion';

const ROW = 48;
const EDGE = 12; // gap to the screen edge
const DANGER = { light: '#D92D20', dark: '#FDA29B' };

// A button and the small popup it opens beside itself.
// `items`: [{ icon, label, onPress, danger, selected }]. Items with `selected`
// set are a choice and show a check on the current one. An item runs after the
// popup is gone, so it may open an alert or a sheet.
// `above` opens it over the button even when there is room below.
// `children` is the button's content; a function also gets whether it is open.
export default function PopupMenu({ theme = 'light', items, align = 'right', above = false, style, hitSlop, accessibilityLabel, children }) {
  const colors = Colors[theme];
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  const button = useRef(null);
  const shown = useRef(new Animated.Value(0)).current;
  const [place, setPlace] = useState(null);

  const open = () => {
    button.current?.measureInWindow((x, y, w, h) => {
      const up = above || y + h + items.length * ROW > height - 80;
      setPlace({
        ...(align === 'left' ? { left: Math.max(EDGE, x) } : { right: Math.max(EDGE, width - x - w) }),
        ...(up ? { bottom: height - y + (above ? 8 : 0) } : { top: y + h - 4 }),
        transformOrigin: `${up ? 'bottom' : 'top'} ${align}`,
      });
      shown.setValue(0);
      Animated.timing(shown, { toValue: 1, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    });
  };

  const close = (then) => {
    Animated.timing(shown, { toValue: 0, duration: 100, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setPlace(null);
      if (then) setTimeout(then, 50);
    });
  };

  return (
    <>
      <TouchableOpacity
        ref={button}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: !!place }}
        onPress={open}
        style={style}
        hitSlop={hitSlop}
        activeOpacity={0.7}
      >
        {typeof children === 'function' ? children(!!place) : children}
      </TouchableOpacity>

      {/* A window of its own only so a tap anywhere else or Back closes it; nothing is dimmed. */}
      <Modal transparent visible={!!place} animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={() => close()}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityRole="button" accessibilityLabel="메뉴 닫기" />
        <Animated.View
          accessibilityViewIsModal
          style={[styles.popup, place, {
            backgroundColor: colors.bgCard,
            borderColor: colors.borderColor,
            opacity: shown,
            transform: [{ scale: reduce ? 1 : shown.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
          }]}
        >
          {items.map((item, i) => {
            const ink = item.danger ? DANGER[theme] : colors.textBody;
            const choice = item.selected !== undefined;
            return (
              <View key={item.label}>
                {i > 0 && <View style={[styles.line, { backgroundColor: colors.borderColor }]} />}
                <TouchableOpacity
                  accessibilityRole="menuitem"
                  accessibilityState={choice ? { selected: item.selected } : undefined}
                  onPress={() => close(item.onPress)}
                  style={styles.item}
                  activeOpacity={0.6}
                >
                  {item.icon && <Ionicons name={item.icon} size={18} color={ink} />}
                  <Text style={[styles.label, { color: ink }, item.selected && styles.selected]}>{item.label}</Text>
                  {choice && <Ionicons name="checkmark" size={18} color={ink} style={{ opacity: item.selected ? 1 : 0 }} />}
                </TouchableOpacity>
              </View>
            );
          })}
        </Animated.View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  popup: {
    position: 'absolute',
    minWidth: 148,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  line: { height: StyleSheet.hairlineWidth, marginHorizontal: 14 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, height: ROW, paddingLeft: 14, paddingRight: 16 },
  label: { flexGrow: 1, fontSize: 14, fontWeight: '700' },
  selected: { fontWeight: '900' },
});
