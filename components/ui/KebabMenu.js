import React from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import PopupMenu from './PopupMenu';
import { headerAction } from './ScreenHeader';

// The one ⋮ button of the app. `items` as in PopupMenu.
export default function KebabMenu({ theme = 'light', items, style = headerAction, size = 20, color, accessibilityLabel = '더보기' }) {
  return (
    <PopupMenu theme={theme} items={items} style={style} accessibilityLabel={accessibilityLabel}>
      <Ionicons name="ellipsis-vertical" size={size} color={color || Colors[theme].textBody} />
    </PopupMenu>
  );
}
