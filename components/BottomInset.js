import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Last child of a bottom sheet: a Modal draws behind the navigation bar, so this
// keeps the sheet's own content above it.
export default function BottomInset() {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ height: bottom }} />;
}
