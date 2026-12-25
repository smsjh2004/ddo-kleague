import React from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Edge-to-edge Android no longer shrinks the window for the keyboard (adjustResize
// does nothing), and iOS never did, so make room for it here. A Modal is its own window
// and needs one too. Full screens on iOS use automaticallyAdjustKeyboardInsets instead.
// padsBottomInset: the content already keeps a bottom safe-area padding of its own,
// which would otherwise show as a gap above the keyboard.
export default function KeyboardSpace({ style, padsBottomInset = false, children }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      enabled={Platform.OS !== 'web'}
      keyboardVerticalOffset={padsBottomInset ? -bottom : 0}
      style={[{ flex: 1 }, style]}
    >
      {children}
    </KeyboardAvoidingView>
  );
}
