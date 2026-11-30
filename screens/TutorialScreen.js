import React, { useState } from 'react';
import { Text, View, TouchableOpacity, SafeAreaView, StyleSheet } from 'react-native';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import Carousel, { Dots } from '../components/ui/Carousel';
import PressableScale from '../components/ui/PressableScale';
import { ScheduleMock, WriteMock, AnalysisMock, WalletMock, MyPageMock } from '../components/ui/ScreenMocks';

// First-run walkthrough after sign-up, built on miniature versions of the real
// screens. The gold ring marks the control each step is about.
const STEPS = [
  { Mock: ScheduleMock, step: '1', title: '경기를 고르고 일지 쓰기', desc: '일정 탭에서 다녀온 경기를 눌러\n바로 직관 일지를 써요.' },
  { Mock: WriteMock, step: '2', title: '스코어와 별점 남기기', desc: '스코어, 별점, 사진, 한 줄 평을\n단계별로 채우고 저장해요.' },
  { Mock: AnalysisMock, step: '3', title: '분석 탭에서 승률 보기', desc: '기록이 쌓이면 직관 승률과\n메이트·날씨별 기록이 보여요.' },
  { Mock: WalletMock, step: '4', title: '지출도 함께 기록', desc: '티켓, 교통, 먹거리, 굿즈를\n경기별로 모아 봐요.' },
  { Mock: MyPageMock, step: '5', title: '구장 도장깨기', desc: '마이 탭에서 업적, 친구,\n원정 구장 빙고를 확인해요.' },
];

export default function TutorialScreen({ theme = 'light', onFinish }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const mockColors = { ...activeColors, ink, accent: isDark ? activeColors.brandRed : activeColors.brandNavy, surface: isDark ? '#222833' : activeColors.brandNavy };

  const [index, setIndex] = useState(0);
  const isLast = index === STEPS.length - 1;

  const renderStep = ({ Mock, step, title, desc }) => (
    <View style={styles.page}>
      <Mock colors={mockColors} />
      <View style={styles.textBlock}>
        <View style={[styles.stepBadge, { backgroundColor: activeColors.bgTag }]}>
          <Text style={[styles.stepText, { color: ink }]}>{step} / {STEPS.length}</Text>
        </View>
        <Text style={[styles.title, { color: ink }]}>{title}</Text>
        <Text style={[styles.desc, { color: activeColors.textMuted }]}>{desc}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[webContentWidth, { flex: 1, backgroundColor: activeColors.bgBody }]}>
      <View style={styles.topRow}>
        {!isLast && (
          <TouchableOpacity onPress={onFinish} style={styles.skipBtn} accessibilityLabel="튜토리얼 건너뛰기">
            <Text style={[styles.skipText, { color: activeColors.textMuted }]}>건너뛰기</Text>
          </TouchableOpacity>
        )}
      </View>

      <Carousel pages={STEPS} index={index} onIndexChange={setIndex} renderPage={renderStep} />

      <View style={styles.footer}>
        <Dots count={STEPS.length} index={index} color={ink} track={activeColors.borderColor} onSelect={setIndex} />
        <PressableScale
          style={[styles.nextBtn, { backgroundColor: isDark ? activeColors.brandRed : activeColors.brandNavy }]}
          onPress={() => (isLast ? onFinish() : setIndex(index + 1))}
        >
          <Text style={styles.nextBtnText}>{isLast ? '시작하기' : '다음'}</Text>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topRow: { height: 48, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 12 },
  skipBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  skipText: { fontSize: 14, fontWeight: '700' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 24 },
  textBlock: { alignItems: 'center', gap: 8 },
  stepBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  stepText: { fontSize: 12, fontWeight: '800' },
  title: { fontSize: 22, fontWeight: '900', textAlign: 'center' },
  desc: { fontSize: 14, fontWeight: '500', lineHeight: 21, textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingBottom: 20, gap: 16 },
  nextBtn: { height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  nextBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
