import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import CharacterAvatar from './CharacterAvatar';
import PressableScale from './ui/PressableScale';
import { speechFor, ANIMALS } from '../utils/characterPoints';
import { Gold } from '../constants/theme';

export function PointChip({ value, dark }) {
  return (
    <View style={[styles.pts, dark && styles.ptsDark]}>
      <View style={styles.coin}><Text style={styles.coinText}>P</Text></View>
      <Text style={[styles.ptsText, dark && { color: '#FFFFFF' }]}>{value.toLocaleString()}</Text>
    </View>
  );
}

// Character card on MyPage: speech bubble, drawing, level, xp bar, points.
export default function CharacterCard({ character, colors, isDark, onOpenCloset }) {
  const { look, mood, level, balance } = character;
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const persona = ANIMALS.find((a) => a.key === look.animal);
  const line = speechFor(look.animal, mood.mood, mood.rain);

  return (
    <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
      <View style={[styles.bubble, { backgroundColor: isDark ? '#2A3140' : colors.brandNavy }]}>
        <Text style={styles.bubbleText}>{line}</Text>
        <View style={[styles.bubbleTail, { borderTopColor: isDark ? '#2A3140' : colors.brandNavy }]} />
      </View>
      <View style={styles.row}>
        <CharacterAvatar look={look} mood={mood.mood} rain={mood.rain} size={118} />
        <View style={styles.info}>
          <Text style={[styles.level, { color: colors.accent }]}>Lv.{level.level} {level.title}</Text>
          {persona ? <Text style={[styles.persona, { color: colors.textMuted }]}>{persona.name} · {persona.persona}</Text> : null}
          <View style={[styles.xpBar, { backgroundColor: colors.bgTag }]}>
            <View style={[styles.xpFill, { width: `${Math.round(level.progress * 100)}%`, backgroundColor: ink }]} />
          </View>
          <Text style={[styles.xpText, { color: colors.textMuted }]}>
            {level.next ? `다음 레벨까지 직관 ${level.toNext}회` : '최고 레벨이에요'}
          </Text>
          <PointChip value={balance} dark={isDark} />
        </View>
      </View>
      <PressableScale onPress={onOpenCloset} style={[styles.btn, { backgroundColor: ink }]} accessibilityRole="button" accessibilityLabel="옷장 꾸미기">
        <Ionicons name="shirt-outline" size={17} color={isDark ? '#0B1F45' : '#FFFFFF'} />
        <Text style={[styles.btnText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>옷장</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 12 },
  bubble: { alignSelf: 'flex-start', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 6, marginBottom: 4, maxWidth: '92%' },
  bubbleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', lineHeight: 18 },
  bubbleTail: { position: 'absolute', left: 34, bottom: -7, width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  info: { flex: 1, gap: 4 },
  level: { fontSize: 13, fontWeight: '900' },
  persona: { fontSize: 12, fontWeight: '600' },
  xpBar: { height: 8, borderRadius: 4, overflow: 'hidden', marginTop: 6 },
  xpFill: { height: 8, borderRadius: 4 },
  xpText: { fontSize: 12, fontWeight: '600' },
  pts: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, height: 30, borderRadius: 999, backgroundColor: '#FFF8E1' },
  ptsDark: { backgroundColor: 'rgba(245,179,1,0.16)' },
  coin: { width: 18, height: 18, borderRadius: 9, backgroundColor: Gold, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#5A4200', fontSize: 11, fontWeight: '900' },
  ptsText: { color: '#5A4200', fontSize: 15, fontWeight: '900' },
  btn: { marginTop: 14, height: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnText: { fontSize: 15, fontWeight: '900' },
});
