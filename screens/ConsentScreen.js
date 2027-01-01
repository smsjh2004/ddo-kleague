import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { PRIVACY_TEXT, TERMS_TEXT } from '../constants/legal';
import LegalText from '../components/LegalText';
import ScreenHeader from '../components/ui/ScreenHeader';
import PressableScale from '../components/ui/PressableScale';
import useBack from '../hooks/useBack';

const ITEMS = [
  { key: 'age', label: '만 14세 이상이에요' },
  { key: 'terms', label: '이용약관에 동의해요', title: '서비스 이용약관', text: TERMS_TEXT },
  { key: 'privacy', label: '개인정보 수집·이용에 동의해요', title: '개인정보 처리방침', text: PRIVACY_TEXT },
];

// First step of signing up. An account that already has a profile never sees it.
export default function ConsentScreen({ theme = 'light', onAgree, onDecline }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const [checked, setChecked] = useState({});
  const [reading, setReading] = useState(null);
  const all = ITEMS.every((item) => checked[item.key]);
  useBack(!!reading, () => setReading(null));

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

  if (reading) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bgBody }]}>
        <ScreenHeader theme={theme} title={reading.title} onBack={() => setReading(null)} />
        <ScrollView contentContainerStyle={styles.doc}><LegalText text={reading.text} color={colors.textBody} /></ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bgBody }]}>
      <ScrollView contentContainerStyle={styles.inner}>
        <Text style={[styles.title, { color: ink }]} accessibilityRole="header">{'약관에 동의하고\n가입을 시작해요'}</Text>
        <View style={{ flex: 1 }} />
        <View style={styles.row}>
          {row('all', '모두 확인하고 동의해요', all, () => setChecked(all ? {} : { age: true, terms: true, privacy: true }), true)}
        </View>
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
          style={[styles.button, { backgroundColor: all ? (isDark ? '#F2F4F7' : colors.brandNavy) : colors.bgTag }]}
          disabled={!all}
          onPress={onAgree}
          accessibilityState={{ disabled: !all }}
          accessibilityLabel="동의하고 계속하기"
        >
          <Text style={[styles.buttonText, { color: all ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textMuted }]}>동의하고 계속하기</Text>
        </PressableScale>
        <TouchableOpacity style={styles.decline} onPress={onDecline} accessibilityRole="button">
          <Text style={[styles.declineText, { color: colors.textMuted }]}>가입 그만두기</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  inner: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 56, paddingBottom: 12 },
  title: { fontSize: 26, lineHeight: 36, fontWeight: '900', marginBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center' },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  label: { flex: 1, fontSize: 14, fontWeight: '600' },
  labelBold: { fontSize: 15, fontWeight: '800' },
  line: { height: 1, marginVertical: 4 },
  view: { minHeight: 48, paddingHorizontal: 8, justifyContent: 'center' },
  viewText: { fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' },
  button: { height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  buttonText: { fontSize: 16, fontWeight: '800' },
  decline: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  declineText: { fontSize: 13, fontWeight: '700' },
  doc: { padding: 20, paddingBottom: 60 },
});
