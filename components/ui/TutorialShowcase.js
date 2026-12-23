import React, { useEffect, useRef } from 'react';
import { Animated, View, Text, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import TeamBadge from '../TeamBadge';
import { Stage, CardTitle, Line, showcaseStyles as s } from './LoginShowcase';
import { useReduceMotion } from '../../utils/motion';

// First-run tutorial visuals. Same stage as the login intro, but each panel is
// labelled with the tab it lives in, the control to use pulses with a gold ring,
// and the floating card shows the action that follows.

const GOLD = '#F5B301';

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
          style={[StyleSheet.absoluteFill, styles.hlRing, {
            opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
            transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }],
          }]}
        />
      )}
    </View>
  );
}

function PanelHead({ title, tab, icon, colors }) {
  return (
    <View style={styles.head}>
      <Text style={[s.panelTitle, { color: colors.ink }]}>{title}</Text>
      <View style={styles.tabPill}>
        <Ionicons name={icon} size={12} color="#8A5A00" />
        <Text style={styles.tabPillText}>{tab} 탭</Text>
      </View>
    </View>
  );
}

function ActionButton({ label, colors }) {
  return (
    <View style={[styles.action, { backgroundColor: colors.accent }]}>
      <Text style={styles.actionText}>{label}</Text>
      <Ionicons name="hand-left" size={14} color={GOLD} />
    </View>
  );
}

export function ScheduleStep({ colors, active }) {
  const days = Array.from({ length: 30 }, (_, i) => i);
  const marks = { 7: '원정', 14: '홈', 21: '홈', 28: '원정' };
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="11월 22일 · 홈" icon="calendar" colors={colors} />
        <View style={s.matchRow}>
          <TeamBadge teamName="화성 FC" size={28} />
          <Text style={[s.matchVs, { color: colors.textMuted }]}>vs</Text>
          <TeamBadge teamName="김포 FC" size={28} />
          <Text style={[s.cardMain, { color: colors.textBody, flex: 1 }]} numberOfLines={1}>화성 FC vs 김포 FC</Text>
        </View>
        <ActionButton label="일지 쓰기" colors={colors} />
      </>
    )}>
      <PanelHead title="11월" tab="일정" icon="calendar" colors={colors} />
      <View style={[s.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={s.grid}>
          {days.map((d) => {
            const cell = (
              <>
                <Text style={[s.gridNum, { color: d % 7 === 0 ? '#D92D20' : colors.textBody }]}>{d + 1}</Text>
                {marks[d] && <Text style={[s.gridMark, { color: colors.textMuted }]}>{marks[d]}</Text>}
              </>
            );
            return d === 21
              ? <Highlight key={d} style={[s.gridCell, styles.dayHl]}>{cell}</Highlight>
              : <View key={d} style={s.gridCell}>{cell}</View>;
          })}
        </View>
      </View>
    </Stage>
  );
}

export function WriteStep({ colors, active }) {
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="한 줄 평" icon="create" colors={colors} />
        <Text style={[s.cardMain, { color: colors.textBody }]}>후반 막판 결승골, 소리 질렀다</Text>
        <ActionButton label="저장" colors={colors} />
      </>
    )}>
      <PanelHead title="일지 쓰기" tab="일지" icon="book" colors={colors} />
      <View style={styles.progress}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={[styles.progressSeg, { backgroundColor: i < 4 ? colors.accent : colors.borderColor }]} />
        ))}
      </View>
      <View style={[s.box, styles.scoreBox, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <TeamBadge teamName="화성 FC" size={30} />
        <Text style={[styles.score, { color: colors.ink }]}>2 : 1</Text>
        <TeamBadge teamName="김포 FC" size={30} />
      </View>
      <View style={[s.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, alignItems: 'center' }]}>
        <Text style={s.stars}>★★★★★</Text>
      </View>
      <View style={[s.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, gap: 6 }]}>
        <Line w="80%" h={6} color={colors.borderColor} />
        <Line w="50%" h={6} color={colors.borderColor} />
      </View>
    </Stage>
  );
}

export function AnalysisStep({ colors, active }) {
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="날씨별 승률" icon="partly-sunny" colors={colors} />
        <View style={s.rowGap}>
          {[['sunny-outline', '맑음', '71%'], ['cloud-outline', '흐림', '50%'], ['rainy-outline', '비', '33%']].map(([icon, label, val]) => (
            <View key={label} style={[styles.weather, { backgroundColor: colors.bgTag }]}>
              <Ionicons name={icon} size={14} color={colors.ink} />
              <Text style={[s.cardSub, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[s.cardMain, { color: colors.ink }]}>{val}</Text>
            </View>
          ))}
        </View>
      </>
    )}>
      <PanelHead title="직관 분석" tab="분석" icon="stats-chart" colors={colors} />
      <Highlight style={{ borderRadius: 14 }}>
        <View style={[s.box, s.rowGap, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <View style={[s.ring, { borderColor: colors.accent, borderLeftColor: colors.bgTag }]}>
            <Text style={[s.ringText, { color: colors.ink }]}>64%</Text>
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={[s.cardMain, { color: colors.ink }]}>직관 승률 · 14경기</Text>
            <View style={s.wdl}>
              <View style={{ flex: 9, backgroundColor: colors.ink }} />
              <View style={{ flex: 2, backgroundColor: '#98A2B3' }} />
              <View style={{ flex: 3, backgroundColor: '#EE3224' }} />
            </View>
          </View>
        </View>
      </Highlight>
      <View style={[s.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, gap: 8 }]}>
        <Line w="40%" color={colors.ink} />
        <Line w="75%" h={6} color={colors.borderColor} />
      </View>
    </Stage>
  );
}

export function WalletStep({ colors, active }) {
  const cats = [['ticket-outline', '티켓'], ['bus-outline', '교통'], ['fast-food-outline', '먹거리'], ['shirt-outline', '굿즈']];
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="지출 추가" icon="wallet" colors={colors} />
        <View style={s.rowGap}>
          {cats.map(([icon, label], i) => (
            <View key={label} style={[styles.cat, i === 0 ? { backgroundColor: colors.accent } : { backgroundColor: colors.bgTag }]}>
              <Ionicons name={icon} size={14} color={i === 0 ? '#FFFFFF' : colors.ink} />
              <Text style={[styles.catText, { color: i === 0 ? '#FFFFFF' : colors.textBody }]}>{label}</Text>
            </View>
          ))}
        </View>
        <Text style={[s.score, { color: colors.ink }]}>18,000원</Text>
      </>
    )}>
      <PanelHead title="나의 지출" tab="지출" icon="wallet" colors={colors} />
      <View style={[s.box, { backgroundColor: colors.surface, borderColor: colors.surface, gap: 6 }]}>
        <Text style={[s.cardSub, { color: '#C7D2E5' }]}>이번 달 직관에 쓴 돈</Text>
        <Text style={s.walletAmt}>224,000원</Text>
      </View>
      <Highlight style={{ borderRadius: 12 }}>
        <View style={[styles.dashed, { borderColor: colors.textMuted }]}>
          <Ionicons name="add" size={16} color={colors.textBody} />
          <Text style={[s.cardMain, { color: colors.textBody }]}>지출 추가</Text>
        </View>
      </Highlight>
    </Stage>
  );
}

export function MyPageStep({ colors, active }) {
  const rows = [['people-outline', '친구'], ['shirt-outline', '굿즈 보관함'], ['location-outline', '원정 구장 도장깨기'], ['settings-outline', '설정']];
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="원정 구장 빙고" icon="location" colors={colors} />
        <Text style={[s.score, { color: colors.ink }]}>5 / 9 구장</Text>
        <View style={[styles.track, { backgroundColor: colors.bgTag }]}>
          <View style={{ width: '56%', height: 8, borderRadius: 4, backgroundColor: GOLD }} />
        </View>
      </>
    )}>
      <PanelHead title="마이" tab="마이" icon="person" colors={colors} />
      <View style={[s.box, s.rowGap, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <TeamBadge teamName="화성 FC" size={32} />
        <View style={{ gap: 4 }}>
          <Text style={[s.cardMain, { color: colors.ink }]}>화성 FC 팬</Text>
          <Text style={[s.cardSub, { color: colors.textMuted }]}>K리그2</Text>
        </View>
      </View>
      {rows.map(([icon, label]) => {
        const row = (
          <View style={[s.box, s.rowGap, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, paddingVertical: 9 }]}>
            <Ionicons name={icon} size={15} color={colors.ink} />
            <Text style={[s.cardMain, { color: colors.textBody, flex: 1 }]}>{label}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </View>
        );
        return label === '원정 구장 도장깨기'
          ? <Highlight key={label} style={{ borderRadius: 14 }}>{row}</Highlight>
          : <View key={label}>{row}</View>;
      })}
    </Stage>
  );
}

const styles = StyleSheet.create({
  hlRing: { borderWidth: 2, borderColor: GOLD, borderRadius: 14, margin: -3 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF4CC', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  tabPillText: { color: '#8A5A00', fontSize: 11, fontWeight: '800' },
  dayHl: { borderRadius: 10 },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: 11, marginTop: 2 },
  actionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  progress: { flexDirection: 'row', gap: 4 },
  progressSeg: { flex: 1, height: 5, borderRadius: 3 },
  scoreBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  score: { fontSize: 26, fontWeight: '900' },
  weather: { flex: 1, alignItems: 'center', gap: 3, borderRadius: 10, paddingVertical: 8 },
  cat: { flex: 1, alignItems: 'center', gap: 3, borderRadius: 10, paddingVertical: 7 },
  catText: { fontSize: 10, fontWeight: '800' },
  dashed: { flexDirection: 'row', gap: 4, height: 42, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
});
