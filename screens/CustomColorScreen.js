import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../constants/Colors';
import { accentVariants, hexToHsv, hsvToHex } from '../utils/colorUtils';
import ColorPicker from '../components/ui/ColorPicker';
import KeyboardSpace from '../components/KeyboardSpace';
import ScreenHeader from '../components/ui/ScreenHeader';

const PRESETS = [
  '#E5484D', '#F76B15', '#D99A00', '#46A758', '#12A594', '#0091FF',
  '#3E63DD', '#6E56CF', '#AB4ABA', '#E93D82', '#8D6E63', '#475467',
];

// A small piece of the app in the picked color, in one theme.
function Preview({ mode, label, accent }) {
  const base = Colors[mode];
  const title = mode === 'dark' ? '#F2F4F7' : accent;
  return (
    <View
      style={[styles.preview, { backgroundColor: base.bgBody, borderColor: base.borderColor }]}
      accessible
      accessibilityLabel={`${label} 미리보기`}
    >
      <Text style={[styles.previewTitle, { color: title }]}>{label}</Text>
      <View style={[styles.previewCard, { backgroundColor: base.bgCard, borderColor: base.borderColor }]}>
        <Text style={[styles.previewRate, { color: accent }]}>68%</Text>
        <View style={[styles.previewTrack, { backgroundColor: base.bgTag }]}>
          <View style={[styles.previewFill, { backgroundColor: accent }]} />
        </View>
      </View>
      <View style={[styles.previewBtn, { backgroundColor: accent }]}>
        <Ionicons name="add" size={14} color="#FFFFFF" />
        <Text style={styles.previewBtnText}>기록</Text>
      </View>
    </View>
  );
}

export default function CustomColorScreen({ theme = 'light', initial, onBack, onApply }) {
  const colors = Colors[theme];
  const [hsv, setHsv] = useState(() => hexToHsv(initial || colors.brandNavy));
  const hex = hsvToHex(hsv.h, hsv.s, hsv.v);
  const [typed, setTyped] = useState(null); // the HEX box while it is being edited
  const variants = accentVariants(hex);

  const pick = (next) => { setTyped(null); setHsv(next); };
  const type = (text) => {
    const digits = text.replace(/[^0-9a-f]/gi, '').slice(0, 6).toUpperCase();
    setTyped(`#${digits}`);
    if (digits.length === 6) setHsv(hexToHsv(`#${digits}`));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBody }}>
      <ScreenHeader theme={theme} title="커스텀 색상" onBack={onBack} />
      <KeyboardSpace>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.previews}>
            <Preview mode="light" label="라이트" accent={variants.light} />
            <Preview mode="dark" label="다크" accent={variants.dark} />
          </View>

          <ColorPicker value={hsv} onChange={pick} />

          <View style={styles.hexRow}>
            <View style={[styles.hexSwatch, { backgroundColor: hex, borderColor: colors.borderColor }]} />
            <TextInput
              style={[styles.hexInput, { backgroundColor: colors.bgInput, borderColor: colors.borderColor, color: colors.textBody }]}
              value={typed ?? hex.toUpperCase()}
              onChangeText={type}
              onBlur={() => setTyped(null)}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              accessibilityLabel="색상 코드"
            />
          </View>

          <View style={styles.presets}>
            {PRESETS.map((preset) => {
              const on = preset === hex.toUpperCase();
              return (
                <TouchableOpacity
                  key={preset}
                  style={styles.presetCell}
                  onPress={() => pick(hexToHsv(preset))}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`색상 ${preset}`}
                >
                  <View style={[styles.preset, { backgroundColor: preset }]}>
                    {on && <Ionicons name="checkmark" size={20} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
        <View style={[styles.footer, { backgroundColor: colors.bgBody, borderTopColor: colors.borderColor }]}>
          <TouchableOpacity
            style={[styles.applyBtn, { backgroundColor: variants[theme] }]}
            onPress={() => onApply(hex)}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Text style={styles.applyText}>적용</Text>
          </TouchableOpacity>
        </View>
      </KeyboardSpace>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  previews: { flexDirection: 'row', gap: 10 },
  preview: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  previewTitle: { fontSize: 13, fontWeight: '900' },
  previewCard: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 6 },
  previewRate: { fontSize: 18, fontWeight: '900' },
  previewTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  previewFill: { width: '68%', height: 6 },
  previewBtn: { height: 32, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  previewBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  hexRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hexSwatch: { width: 46, height: 46, borderRadius: 12, borderWidth: 1 },
  hexInput: { flex: 1, height: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  presetCell: { width: `${100 / 6}%`, height: 48, alignItems: 'center', justifyContent: 'center' },
  preset: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1 },
  applyBtn: { height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  applyText: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
});
