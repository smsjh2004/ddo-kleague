// Drop-in replacement for RN's Alert.alert(title, message, buttons) that renders
// through our own themed in-app modal (AppAlertHost) instead of the native
// OS dialog / window.confirm, so it looks and behaves the same on web and native.
//
// iOS cannot show that modal while a sheet is open, so it uses its own dialog there.
import { Alert, Platform } from 'react-native';

let listener = null;

export function registerAlertListener(fn) {
  listener = fn;
}

export function showAlert(title, message, buttons) {
  if (Platform.OS === 'ios') {
    Alert.alert(title, message, buttons);
    return;
  }
  if (listener) {
    listener({ title, message, buttons });
  }
}
