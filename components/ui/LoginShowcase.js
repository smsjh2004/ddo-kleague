import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TeamBadge from '../TeamBadge';
import FadeInUp from './FadeInUp';

// Login intro visuals: a large slice of a real screen with one highlight card
// floating over its corner, under a dark caption bubble.

const NAVY = '#001C48';
const GOLD = '#F5B301';

export function Bubble({ text }) {
  return (
    <View style={styles.bubbleWrap}>
      <View style={styles.bubble}>
        <Text style={styles.bubbleText}>{text}</Text>
      </View>
      <View style={styles.bubbleTail} />
    </View>
  );
}

export function Stage({ colors, children, card, active }) {
  const { width } = useWindowDimensions();
  const panelW = Math.min(width - 72, 320);
  return (
    <View style={[styles.stage, { width: panelW + 24 }]}>
      <View style={[styles.panel, { width: panelW, backgroundColor: colors.bgBody, borderColor: colors.borderColor }]}>
        {children}
      </View>
      {active && (
        <FadeInUp delay={150} distance={24} style={[styles.floatCard, { width: Math.min(250, panelW * 0.82), backgroundColor: colors.bgCard, borderColor: GOLD }]}>
          {card}
        </FadeInUp>
      )}
    </View>
  );
}

export const Line = ({ w, h = 8, color }) => <View style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: color }} />;

export function CardTitle({ title, icon, colors }) {
  return (
    <View style={styles.cardTitleRow}>
      <Text style={[styles.cardTitle, { color: colors.ink }]}>{title}</Text>
      <View style={[styles.cardIcon, { backgroundColor: '#FFF4CC' }]}>
        <Ionicons name={icon} size={18} color="#8A5A00" />
      </View>
    </View>
  );
}

export function ScheduleShowcase({ colors, active }) {
  const days = Array.from({ length: 30 }, (_, i) => i);
  const marks = { 6: '원정', 13: '홈', 20: '원정', 27: '홈' };
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="다음 직관" icon="calendar" colors={colors} />
        <View style={styles.matchRow}>
          <TeamBadge teamName="김포 FC" size={30} />
          <Text style={[styles.matchVs, { color: colors.textMuted }]}>vs</Text>
          <TeamBadge teamName="화성 FC" size={30} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardMain, { color: colors.textBody }]}>김포 FC vs 화성 FC</Text>
            <Text style={[styles.cardSub, { color: colors.textMuted }]}>김포솔터축구장</Text>
          </View>
        </View>
      </>
    )}>
      <Text style={[styles.panelTitle, { color: colors.ink }]}>11월</Text>
      <View style={styles.chips}>
        {['내 팀', '전체', 'K리그1', 'K리그2'].map((c, i) => (
          <View key={c} style={[styles.chip, i === 0 ? { backgroundColor: colors.accent } : { backgroundColor: colors.bgCard, borderColor: colors.borderColor, borderWidth: 1 }]}>
            <Text style={[styles.chipText, { color: i === 0 ? '#FFFFFF' : colors.textBody }]}>{c}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={styles.grid}>
          {days.map((d) => (
            <View key={d} style={styles.gridCell}>
              <Text style={[styles.gridNum, { color: d % 7 === 0 ? '#D92D20' : colors.textBody }]}>{d + 1}</Text>
              {marks[d] && <Text style={[styles.gridMark, { color: colors.textMuted }]}>{marks[d]}</Text>}
            </View>
          ))}
        </View>
      </View>
    </Stage>
  );
}

export function DiaryShowcase({ colors, active }) {
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="오늘의 직관 일지" icon="book" colors={colors} />
        <Text style={[styles.score, { color: colors.ink }]}>2 : 1 승리</Text>
        <Text style={styles.stars}>★★★★★</Text>
        <Text style={[styles.cardSub, { color: colors.textMuted }]}>후반 막판 결승골, 소리 질렀다</Text>
      </>
    )}>
      <Text style={[styles.panelTitle, { color: colors.ink }]}>직관 일지</Text>
      {[0, 1].map((i) => (
        <View key={i} style={[styles.box, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, padding: 0, overflow: 'hidden' }]}>
          <View style={[styles.photo, { backgroundColor: i === 0 ? '#D6DEEA' : '#E4DED3' }]}>
            <Ionicons name="image-outline" size={22} color="#98A2B3" />
            <View style={[styles.photoBadge, { backgroundColor: i === 0 ? NAVY : '#B42318' }]}>
              <Text style={styles.photoBadgeText}>{i === 0 ? '승리' : '패배'}</Text>
            </View>
          </View>
          <View style={{ padding: 10, gap: 6 }}>
            <Line w="70%" color={colors.ink} />
            <Line w="45%" h={6} color={colors.borderColor} />
          </View>
        </View>
      ))}
    </Stage>
  );
}

export function AnalysisShowcase({ colors, active }) {
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="승리 메이트" icon="people" colors={colors} />
        {[['연인', 100], ['친구', 67], ['혼관', 40]].map(([name, wr]) => (
          <View key={name} style={styles.mateRow}>
            <Text style={[styles.mateName, { color: colors.textBody }]}>{name}</Text>
            <View style={[styles.mateTrack, { backgroundColor: colors.bgTag }]}>
              <View style={{ width: `${wr}%`, height: 6, borderRadius: 3, backgroundColor: colors.accent }} />
            </View>
            <Text style={[styles.mateVal, { color: colors.ink }]}>{wr}%</Text>
          </View>
        ))}
      </>
    )}>
      <Text style={[styles.panelTitle, { color: colors.ink }]}>직관 분석</Text>
      <View style={[styles.box, styles.rowGap, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={[styles.ring, { borderColor: colors.accent, borderLeftColor: colors.bgTag }]}>
          <Text style={[styles.ringText, { color: colors.ink }]}>64%</Text>
        </View>
        <View style={{ flex: 1, gap: 8 }}>
          <Text style={[styles.cardMain, { color: colors.ink }]}>14경기</Text>
          <View style={styles.wdl}>
            <View style={{ flex: 9, backgroundColor: colors.ink }} />
            <View style={{ flex: 2, backgroundColor: '#98A2B3' }} />
            <View style={{ flex: 3, backgroundColor: '#EE3224' }} />
          </View>
        </View>
      </View>
      <View style={styles.rowGap}>
        {[['sunny-outline', '맑음', '71%'], ['cloud-outline', '흐림', '50%']].map(([icon, label, val]) => (
          <View key={label} style={[styles.box, { flex: 1, backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <View style={styles.rowGap}><Ionicons name={icon} size={13} color={colors.ink} /><Text style={[styles.cardSub, { color: colors.textMuted }]}>{label}</Text></View>
            <Text style={[styles.tileVal, { color: colors.ink }]}>{val}</Text>
          </View>
        ))}
      </View>
    </Stage>
  );
}

export function WalletShowcase({ colors, active }) {
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="경기별 지출" icon="wallet" colors={colors} />
        {[['29', '김포 FC vs 화성 FC', '128,000원', '#FFE8DB'], ['07', '김해 FC 2008 vs 화성 FC', '96,000원', '#E3F7EE']].map(([d, t, a, bg]) => (
          <View key={d} style={styles.expRow}>
            <View style={[styles.expBadge, { backgroundColor: bg }]}><Text style={styles.expBadgeText}>{d}</Text></View>
            <Text style={[styles.expTitle, { color: colors.textBody }]} numberOfLines={1}>{t}</Text>
            <Text style={[styles.expAmt, { color: colors.ink }]}>{a}</Text>
          </View>
        ))}
      </>
    )}>
      <Text style={[styles.panelTitle, { color: colors.ink }]}>나의 지출</Text>
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.surface, gap: 8 }]}>
        <Text style={[styles.cardSub, { color: '#C7D2E5' }]}>이번 달 직관에 쓴 돈</Text>
        <Text style={styles.walletAmt}>224,000원</Text>
        <View style={styles.wdl}>
          <View style={{ flex: 2, backgroundColor: '#FFA07A' }} />
          <View style={{ flex: 1, backgroundColor: '#EE3224' }} />
          <View style={{ flex: 3, backgroundColor: '#64748B' }} />
          <View style={{ flex: 4, backgroundColor: '#FBC02D' }} />
        </View>
      </View>
    </Stage>
  );
}

export function BingoShowcase({ colors, active }) {
  const cells = ['수원', '부산', '목동', '대구', '김포', '수원', '아산', '천안', '성남', '경남', '파주', '용인'];
  const stamped = new Set([3, 4, 5, 9, 11]);
  return (
    <Stage colors={colors} active={active} card={(
      <>
        <CardTitle title="원정 구장 빙고" icon="location" colors={colors} />
        <Text style={[styles.score, { color: colors.ink }]}>8 / 16 구장</Text>
        <View style={[styles.mateTrack, { backgroundColor: colors.bgTag, flex: 0, height: 8 }]}>
          <View style={{ width: '50%', height: 8, borderRadius: 4, backgroundColor: GOLD }} />
        </View>
        <Text style={[styles.cardSub, { color: colors.textMuted }]}>남은 구장 8곳</Text>
      </>
    )}>
      <Text style={[styles.panelTitle, { color: colors.ink }]}>원정 구장 도장깨기</Text>
      <View style={styles.bingo}>
        {cells.map((c, i) => (
          <View key={i} style={[styles.bingoCell, { backgroundColor: stamped.has(i) ? '#FEF3F2' : colors.bgCard, borderColor: stamped.has(i) ? '#FECDCA' : colors.borderColor }]}>
            {stamped.has(i) && <View style={styles.bingoRing} />}
            <Text style={[styles.bingoText, { color: stamped.has(i) ? '#B42318' : colors.textBody }]}>{c}</Text>
          </View>
        ))}
      </View>
    </Stage>
  );
}

const styles = StyleSheet.create({
  bubbleWrap: { alignItems: 'center', marginBottom: 18 },
  bubble: { backgroundColor: '#1D2939', borderRadius: 18, paddingHorizontal: 20, paddingVertical: 14 },
  bubbleText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', lineHeight: 22, textAlign: 'center' },
  bubbleTail: { width: 0, height: 0, borderLeftWidth: 9, borderRightWidth: 9, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#1D2939' },
  stage: { height: 380, paddingBottom: 44 },
  panel: { flex: 1, borderRadius: 24, borderWidth: 1, padding: 14, gap: 10, overflow: 'hidden' },
  panelTitle: { fontSize: 17, fontWeight: '900' },
  floatCard: { position: 'absolute', right: 0, bottom: 0, borderWidth: 1.5, borderRadius: 18, padding: 14, gap: 8, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 20, elevation: 8 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '900' },
  cardIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cardMain: { fontSize: 13, fontWeight: '800' },
  cardSub: { fontSize: 11, fontWeight: '600' },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  matchVs: { fontSize: 11, fontWeight: '800' },
  chips: { flexDirection: 'row', gap: 5 },
  chip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 11, fontWeight: '700' },
  box: { borderWidth: 1, borderRadius: 14, padding: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '14.28%', height: 34, alignItems: 'center', paddingTop: 3 },
  gridNum: { fontSize: 10, fontWeight: '700' },
  gridMark: { fontSize: 8, fontWeight: '700', marginTop: 2 },
  photo: { height: 70, alignItems: 'center', justifyContent: 'center' },
  photoBadge: { position: 'absolute', top: 8, left: 8, borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  photoBadgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  score: { fontSize: 18, fontWeight: '900' },
  stars: { fontSize: 14, color: GOLD, letterSpacing: 1 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ring: { width: 64, height: 64, borderRadius: 32, borderWidth: 8, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontSize: 13, fontWeight: '900' },
  wdl: { flexDirection: 'row', height: 7, borderRadius: 4, overflow: 'hidden', gap: 2 },
  tileVal: { fontSize: 18, fontWeight: '900', marginTop: 4 },
  mateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mateName: { width: 30, fontSize: 12, fontWeight: '700' },
  mateTrack: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  mateVal: { width: 38, fontSize: 12, fontWeight: '800', textAlign: 'right' },
  walletAmt: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  expRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  expBadge: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  expBadgeText: { fontSize: 11, fontWeight: '900', color: '#344054' },
  expTitle: { flex: 1, fontSize: 11, fontWeight: '700' },
  expAmt: { fontSize: 12, fontWeight: '900' },
  bingo: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  bingoCell: { width: '22.5%', aspectRatio: 1, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  bingoRing: { position: 'absolute', width: '76%', height: '76%', borderRadius: 999, borderWidth: 2, borderColor: '#EE3224', opacity: 0.3 },
  bingoText: { fontSize: 11, fontWeight: '800' },
});

export const showcaseStyles = styles;
