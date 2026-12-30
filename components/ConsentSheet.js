import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Modal from './ui/AppModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { PRIVACY_TEXT, TERMS_TEXT } from '../constants/legal';
import LegalText from './LegalText';
import ScreenHeader from './ui/ScreenHeader';
import PressableScale from './ui/PressableScale';

const ITEMS = [
  { key: 'age', label: '만 14세 이상이에요' },
  { key: 'terms', label: '이용약관에 동의해요', title: '서비스 이용약관', text: TERMS_TEXT },
  { key: 'privacy', label: '개인정보 수집·이용에 동의해요', title: '개인정보 처리방침', text: PRIVACY_TEXT },
];

const LOGINS = {
  kakao: { name: '카카오', bg: '#FEE500', text: '#191919' },
  google: { name: 'Google', bg: '#FFFFFF', text: '#1F1F1F', border: '#747775' },
  apple: { name: 'Apple', bg: '#000000', text: '#FFFFFF' },
};

// Asked before any login opens; nothing is collected until all are checked.
export default function ConsentSheet({ theme = 'light', provider = 'kakao', visible, onClose, onAgree }) {
  const insets = useSafeAreaInsets();
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  // Black would not stand out on the dark sheet, so Apple's colors swap.
  const login = provider === 'apple' && isDark ? { name: 'Apple', bg: '#FFFFFF', text: '#000000' } : LOGINS[provider];
  const agree = `동의하고 ${login.name}로 계속하기`;
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const [checked, setChecked] = useState({});
  const [reading, setReading] = useState(null);
  const all = ITEMS.every((item) => checked[item.key]);

  useEffect(() => {
    if (visible) { setChecked({}); setReading(null); }
  }, [visible]);

  const row = (key, label, on, onPress, bold) => (
    <TouchableOpacity
      key={key}
      style={styles.check}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!on }}
      accessibilityLabel={label}
    >
      <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? ink : colors.textMuted} />
      <Text style={[styles.label, bold && styles.labelBold, { color: bold ? ink : colors.textBody }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent={!reading} animationType="slide" onRequestClose={() => (reading ? setReading(null) : onClose())}>
      {reading ? (
        <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: colors.bgBody }}>
          <ScreenHeader theme={theme} title={reading.title} onBack={() => setReading(null)} />
          <ScrollView contentContainerStyle={styles.doc}><LegalText text={reading.text} color={colors.textBody} /></ScrollView>
        </View>
      ) : (
        <View style={styles.backdrop}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="닫기" />
          <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom, backgroundColor: colors.bgCard }]}>
            <Text style={[styles.title, { color: ink }]}>시작하기 전에 확인해 주세요</Text>
            {row('all', '모두 확인하고 동의해요', all, () => setChecked(all ? {} : { age: true, terms: true, privacy: true }), true)}
            <View style={[styles.line, { backgroundColor: colors.borderColor }]} />
            {ITEMS.map((item) => (
              <View key={item.key} style={styles.row}>
                {row(item.key, `(필수) ${item.label}`, checked[item.key], () => setChecked((c) => ({ ...c, [item.key]: !c[item.key] })))}
                {item.text && (
                  <TouchableOpacity style={styles.view} onPress={() => setReading(item)} accessibilityRole="button" accessibilityLabel={`${item.title} 보기`}>
                    <Text style={[styles.viewText, { color: colors.textMuted }]}>보기</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <PressableScale
              style={[styles.button, { backgroundColor: all ? login.bg : colors.bgTag }, all && login.border && { borderWidth: 1, borderColor: login.border }]}
              disabled={!all}
              onPress={onAgree}
              accessibilityState={{ disabled: !all }}
              accessibilityLabel={agree}
            >
              <Text style={[styles.buttonText, { color: all ? login.text : colors.textMuted }]}>{agree}</Text>
            </PressableScale>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  label: { flex: 1, fontSize: 14, fontWeight: '600' },
  labelBold: { fontSize: 15, fontWeight: '800' },
  line: { height: 1, marginVertical: 4 },
  view: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' },
  viewText: { fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  button: { height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  buttonText: { fontSize: 16, fontWeight: '800' },
  doc: { padding: 20, paddingBottom: 60 },
});
