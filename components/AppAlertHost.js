import React, { useState, useEffect } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import Modal from './ui/AppModal';
import PressableScale from './ui/PressableScale';
import { Colors } from '../constants/Colors';
import { Popup, Radius } from '../constants/theme';
import { registerAlertListener } from '../utils/appAlert';

// Mounted once near the app root. Confirmations, validation errors, and other
// messages that used to go through Alert.alert/window.confirm all render here
// instead, so the look is consistent and themed on both web and native.
export default function AppAlertHost({ theme = 'light' }) {
  const [alertData, setAlertData] = useState(null);
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';

  useEffect(() => {
    registerAlertListener((data) => setAlertData(data));
    return () => registerAlertListener(null);
  }, []);

  if (!alertData) return null;

  const buttons = alertData.buttons && alertData.buttons.length > 0
    ? alertData.buttons
    : [{ text: '확인' }];
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  // The last button is the main one, unless it only closes the dialog.
  const paint = (btn, idx) => {
    if (btn.style === 'destructive') return { fill: '#D92D20', text: '#FFFFFF' };
    if (idx < buttons.length - 1 || (btn.style === 'cancel' && buttons.length > 1)) return { fill: activeColors.bgTag, text: activeColors.textBody };
    return { fill: ink, text: isDark ? '#0B1F45' : '#FFFFFF' };
  };

  const handlePress = (btn) => {
    setAlertData(null);
    if (btn.onPress) btn.onPress();
  };

  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => setAlertData(null)}>
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: activeColors.bgCard }]} accessibilityViewIsModal>
          <ScrollView style={styles.text} alwaysBounceVertical={false}>
            {alertData.title ? <Text style={[styles.title, { color: ink }]} accessibilityRole="header">{alertData.title}</Text> : null}
            {alertData.message ? <Text style={[styles.message, { color: isDark ? activeColors.textMuted : '#475467' }]}>{alertData.message}</Text> : null}
          </ScrollView>
          <View style={[styles.buttons, buttons.length > 2 && { flexDirection: 'column' }]}>
            {buttons.map((btn, idx) => {
              const { fill, text } = paint(btn, idx);
              return (
                <PressableScale
                  key={idx}
                  containerStyle={buttons.length > 2 ? null : { flex: 1 }}
                  style={[styles.btn, { backgroundColor: fill }]}
                  onPress={() => handlePress(btn)}
                >
                  <Text style={[styles.btnText, { color: text }]}>{btn.text}</Text>
                </PressableScale>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: Popup.dim, alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { width: '100%', maxWidth: 340, maxHeight: '85%', borderRadius: Radius.sheet, paddingTop: 26, paddingHorizontal: 20, paddingBottom: 20, boxShadow: Popup.card },
  text: { flexGrow: 0, flexShrink: 1, paddingHorizontal: 4 },
  title: { fontSize: 18, lineHeight: 25, fontWeight: '800' },
  message: { fontSize: 14.5, lineHeight: 22, fontWeight: '500', marginTop: 6 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 22 },
  btn: { minHeight: 50, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15.5, fontWeight: '800', textAlign: 'center' },
});
