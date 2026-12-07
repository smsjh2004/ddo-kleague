import React, { useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import Carousel, { Dots } from '../components/ui/Carousel';
import PressableScale from '../components/ui/PressableScale';
import { Bubble } from '../components/ui/LoginShowcase';
import { ScheduleStep, WriteStep, AnalysisStep, WalletStep, MyPageStep } from '../components/ui/TutorialShowcase';

// First-run walkthrough after sign-up, in the same look as the login intro:
// a caption bubble over a slice of the real screen. The gold ring marks the
// control each step is about.
const STEPS = [
  { Step: ScheduleStep, text: '다녀온 경기 날짜를 누르고\n일지 쓰기를 눌러요.' },
  { Step: WriteStep, text: '스코어, 별점, 사진, 한 줄 평을\n채우고 저장하면 끝.' },
  { Step: AnalysisStep, text: '기록이 쌓이면 분석 탭에서\n직관 승률과 날씨별 기록을 봐요.' },
  { Step: WalletStep, text: '지출 탭에서 지출 추가를 눌러\n티켓·교통·먹거리·굿즈를 남겨요.' },
  { Step: MyPageStep, text: '마이 탭 원정 구장 도장깨기에서\n다녀온 구장 빙고를 채워요.' },
];

export default function TutorialScreen({ theme = 'light', onFinish }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const accent = isDark ? activeColors.brandRed : activeColors.brandNavy;
  const stepColors = { ...activeColors, ink, accent, surface: isDark ? '#222833' : activeColors.brandNavy };

  const [index, setIndex] = useState(0);
  const isLast = index === STEPS.length - 1;

  const renderStep = ({ Step, text }, i, active) => (
    <View style={styles.page}>
      <Bubble text={text} />
      <Step colors={stepColors} active={active} />
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: activeColors.bgBody }]}>
      <View style={styles.inner}>
        <View style={styles.topRow}>
          <Text style={[styles.stepText, { color: activeColors.textMuted }]}>
            <Text style={{ color: ink }}>{index + 1}</Text> / {STEPS.length}
          </Text>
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
            style={[styles.nextBtn, { backgroundColor: accent }]}
            onPress={() => (isLast ? onFinish() : setIndex(index + 1))}
          >
            <Text style={styles.nextBtnText}>{isLast ? '시작하기' : '다음'}</Text>
          </PressableScale>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  topRow: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  stepText: { fontSize: 14, fontWeight: '800' },
  skipBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  skipText: { fontSize: 14, fontWeight: '700' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20, gap: 16 },
  nextBtn: { height: 54, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  nextBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
});
