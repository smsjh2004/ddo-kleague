import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useReduceMotion } from '../../utils/motion';

// Miniature app screens for the tutorial. Each mock mirrors a real screen and
// marks the control the step talks about with a pulsing gold ring.

const GOLD = '#F5B301';
const TABS = [
  { key: 'schedule', icon: 'calendar' },
  { key: 'record', icon: 'book' },
  { key: 'analysis', icon: 'stats-chart' },
  { key: 'wallet', icon: 'wallet' },
  { key: 'mypage', icon: 'person' },
];

function Highlight({ children, style }) {
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return undefined;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1400, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce]);
  return (
    <View style={style}>
      {children}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.hlRing]} />
      {!reduce && (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.hlPulse, {
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) }],
          }]}
        />
      )}
    </View>
  );
}

function PhoneFrame({ title, tab, highlightTab, colors, children }) {
  return (
    <View style={[styles.phone, { backgroundColor: colors.bgBody, borderColor: colors.borderColor }]}>
      <View style={[styles.phoneHeader, { backgroundColor: colors.bgApp }]}>
        <Text style={[styles.phoneTitle, { color: colors.ink }]}>{title}</Text>
      </View>
      <View style={styles.phoneBody}>{children}</View>
      <View style={[styles.phoneTabs, { backgroundColor: colors.bgApp, borderTopColor: colors.borderColor }]}>
        {TABS.map((t) => {
          const on = t.key === tab;
          const icon = <Ionicons name={on ? t.icon : `${t.icon}-outline`} size={15} color={on ? colors.ink : colors.textMuted} />;
          return (
            <View key={t.key} style={styles.phoneTab}>
              {highlightTab && on ? <Highlight style={styles.phoneTabHl}>{icon}</Highlight> : icon}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const Bar = ({ w = '100%', h = 8, color, style }) => <View style={[{ width: w, height: h, borderRadius: h / 2, backgroundColor: color }, style]} />;

export function ScheduleMock({ colors }) {
  const days = Array.from({ length: 28 }, (_, i) => i + 1);
  return (
    <PhoneFrame title="경기 일정" tab="schedule" colors={colors}>
      <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={styles.grid}>
          {days.map((d) => (
            <View key={d} style={styles.gridCell}>
              <Text style={[styles.gridNum, { color: colors.textBody }, d === 22 && { fontWeight: '900' }]}>{d}</Text>
              {(d === 8 || d === 22) && <View style={[styles.gridDot, { backgroundColor: d === 22 ? '#EE3224' : colors.accent }]} />}
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.card, styles.row, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={{ flex: 1, gap: 4 }}>
          <Bar w="70%" color={colors.ink} />
          <Bar w="45%" h={6} color={colors.borderColor} />
        </View>
        <Highlight style={[styles.miniBtn, { backgroundColor: colors.accent }]}>
          <Text style={styles.miniBtnText}>일지 쓰기</Text>
        </Highlight>
      </View>
    </PhoneFrame>
  );
}

export function WriteMock({ colors }) {
  return (
    <PhoneFrame title="일지 쓰기" tab="record" colors={colors}>
      <View style={styles.row}>
        {[1, 2, 3, 4, 5].map((s) => (
          <View key={s} style={[styles.stepDot, { backgroundColor: s <= 2 ? colors.accent : colors.borderColor }, s === 2 && { backgroundColor: GOLD }]} />
        ))}
      </View>
      <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, alignItems: 'center', gap: 6 }]}>
        <Text style={[styles.score, { color: colors.ink }]}>2 : 1</Text>
        <Text style={styles.stars}>★★★★<Text style={{ color: colors.borderColor }}>★</Text></Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, gap: 5 }]}>
        <Bar w="90%" h={6} color={colors.borderColor} />
        <Bar w="60%" h={6} color={colors.borderColor} />
      </View>
      <Highlight style={[styles.wideBtn, { backgroundColor: colors.accent }]}>
        <Text style={styles.miniBtnText}>저장</Text>
      </Highlight>
    </PhoneFrame>
  );
}

export function AnalysisMock({ colors }) {
  return (
    <PhoneFrame title="직관 분석" tab="analysis" highlightTab colors={colors}>
      <View style={[styles.card, styles.row, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, gap: 10 }]}>
        <View style={[styles.ring, { borderColor: colors.accent, borderRightColor: colors.borderColor }]}>
          <Text style={[styles.ringText, { color: colors.ink }]}>64%</Text>
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          <Bar w="60%" color={colors.ink} />
          <View style={styles.wdl}>
            <View style={{ flex: 7, backgroundColor: colors.accent }} />
            <View style={{ flex: 2, backgroundColor: '#98A2B3' }} />
            <View style={{ flex: 2, backgroundColor: '#EE3224' }} />
          </View>
        </View>
      </View>
      <View style={styles.row}>
        {['맑음', '흐림'].map((w) => (
          <View key={w} style={[styles.card, { flex: 1, backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <Text style={[styles.tiny, { color: colors.textMuted }]}>{w}</Text>
            <Text style={[styles.tileVal, { color: colors.ink }]}>{w === '맑음' ? '71%' : '50%'}</Text>
          </View>
        ))}
      </View>
    </PhoneFrame>
  );
}

export function WalletMock({ colors }) {
  return (
    <PhoneFrame title="나의 지출" tab="wallet" colors={colors}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surface, gap: 6 }]}>
        <Text style={[styles.tiny, { color: '#C7D2E5' }]}>이번 달 직관에 쓴 돈</Text>
        <Text style={styles.wallet}>128,000원</Text>
        <View style={styles.wdl}>
          <View style={{ flex: 2, backgroundColor: '#FFA07A' }} />
          <View style={{ flex: 1, backgroundColor: '#EE3224' }} />
          <View style={{ flex: 3, backgroundColor: '#64748B' }} />
          <View style={{ flex: 4, backgroundColor: '#FBC02D' }} />
        </View>
      </View>
      <View style={[styles.card, styles.row, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={[styles.badge, { backgroundColor: '#FFE8DB' }]} />
        <View style={{ flex: 1, gap: 4 }}>
          <Bar w="70%" color={colors.ink} />
          <Bar w="40%" h={6} color={colors.borderColor} />
        </View>
      </View>
      <Highlight style={[styles.dashed, { borderColor: colors.textMuted }]}>
        <Text style={[styles.tiny, { color: colors.textBody, fontWeight: '800' }]}>+ 지출 추가</Text>
      </Highlight>
    </PhoneFrame>
  );
}

export function MyPageMock({ colors }) {
  const items = [['ribbon-outline', '업적'], ['people-outline', '친구'], ['shirt-outline', '굿즈 보관함'], ['location-outline', '원정 구장 도장깨기']];
  return (
    <PhoneFrame title="마이" tab="mypage" colors={colors}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.surface, height: 52 }]} />
      {items.map(([icon, label]) => {
        const row = (
          <View style={[styles.card, styles.row, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <Ionicons name={icon} size={14} color={colors.ink} />
            <Text style={[styles.tiny, { color: colors.textBody, fontWeight: '700' }]}>{label}</Text>
          </View>
        );
        return label === '원정 구장 도장깨기' ? <Highlight key={label} style={{ borderRadius: 10 }}>{row}</Highlight> : <View key={label}>{row}</View>;
      })}
    </PhoneFrame>
  );
}

const styles = StyleSheet.create({
  phone: { width: 220, height: 400, borderRadius: 28, borderWidth: 6, overflow: 'hidden' },
  phoneHeader: { height: 38, justifyContent: 'center', paddingHorizontal: 12 },
  phoneTitle: { fontSize: 12, fontWeight: '900' },
  phoneBody: { flex: 1, padding: 10, gap: 8 },
  phoneTabs: { height: 40, flexDirection: 'row', borderTopWidth: 1 },
  phoneTab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phoneTabHl: { padding: 5, borderRadius: 10 },
  card: { borderWidth: 1, borderRadius: 10, padding: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '14.28%', height: 24, alignItems: 'center', justifyContent: 'center' },
  gridNum: { fontSize: 8, fontWeight: '600' },
  gridDot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  miniBtn: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 6 },
  miniBtnText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  wideBtn: { borderRadius: 9, height: 30, alignItems: 'center', justifyContent: 'center', marginTop: 'auto' },
  stepDot: { width: 14, height: 14, borderRadius: 7 },
  score: { fontSize: 22, fontWeight: '900' },
  stars: { fontSize: 13, color: GOLD, letterSpacing: 1 },
  ring: { width: 50, height: 50, borderRadius: 25, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontSize: 11, fontWeight: '900' },
  wdl: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', gap: 2 },
  tiny: { fontSize: 9, fontWeight: '600' },
  tileVal: { fontSize: 15, fontWeight: '900', marginTop: 2 },
  wallet: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  badge: { width: 26, height: 26, borderRadius: 8 },
  dashed: { height: 30, borderRadius: 9, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  hlRing: { borderWidth: 2, borderColor: GOLD, borderRadius: 10, margin: -3 },
  hlPulse: { borderWidth: 2, borderColor: GOLD, borderRadius: 12, margin: -3 },
});
