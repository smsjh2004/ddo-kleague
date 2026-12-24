import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/Colors';
import { describeError } from '../../utils/apiError';

// Shown in place of a list that could not be loaded: the cause and a retry.
export default function LoadError({ theme = 'light', error, onRetry, style }) {
  const colors = Colors[theme];
  const { kind, title, body, code } = describeError(error);
  return (
    <View style={[styles.box, { borderColor: colors.borderColor }, style]} accessibilityLiveRegion="polite">
      <Ionicons name={kind === 'offline' ? 'cloud-offline-outline' : 'alert-circle-outline'} size={28} color={colors.textMuted} />
      <Text style={[styles.title, { color: colors.textBody }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.textMuted }]}>{body}</Text>
      <Text style={[styles.code, { color: colors.textMuted }]}>오류 코드 {code}</Text>
      <TouchableOpacity onPress={onRetry} style={[styles.button, { borderColor: colors.borderColor }]} accessibilityRole="button">
        <Text style={[styles.buttonText, { color: colors.textBody }]}>다시 시도</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 12, paddingVertical: 24, paddingHorizontal: 16, alignItems: 'center', gap: 6 },
  title: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 12.5, fontWeight: '600', textAlign: 'center' },
  code: { fontSize: 11, fontWeight: '600' },
  button: { marginTop: 6, minHeight: 40, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 13, fontWeight: '800' },
});
