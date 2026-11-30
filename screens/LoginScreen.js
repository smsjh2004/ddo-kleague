import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { Colors } from '../constants/Colors';
import { signInWithKakao } from '../utils/auth';
import { showAlert } from '../utils/appAlert';
import { Ionicons } from '@expo/vector-icons';
import Carousel, { Dots } from '../components/ui/Carousel';
import FadeInUp from '../components/ui/FadeInUp';
import PressableScale from '../components/ui/PressableScale';

// Feature intro shown before login: swipe through what the app does,
// with the Kakao button always available below.
const SLIDES = [
  {
    icon: 'football',
    eyebrow: '또직관',
    title: '직관의 모든 순간을\n한곳에 기록해요',
    desc: 'K리그 직관 기록 앱',
    chips: ['K리그1', 'K리그2', '코리아컵'],
  },
  {
    icon: 'calendar',
    eyebrow: '경기 일정',
    title: '내 팀 경기를\n한눈에 확인해요',
    desc: '홈·원정, 결과, 직관 기록까지 달력에',
    chips: ['홈', '원정', '기록 완료'],
  },
  {
    icon: 'book',
    eyebrow: '직관 일지',
    title: '사진과 스코어로\n그날을 남겨요',
    desc: '별점, 날씨, 함께한 메이트, 한 줄 평',
    chips: ['사진', '별점', '한 줄 평'],
  },
  {
    icon: 'stats-chart',
    eyebrow: '직관 분석',
    title: '내가 가면 이기는지\n숫자로 확인해요',
    desc: '승률, 메이트별·날씨별 기록',
    chips: ['직관 승률', '승리 메이트', '날씨별'],
  },
  {
    icon: 'wallet',
    eyebrow: '지출 · 도장깨기',
    title: '쓴 돈도, 다녀온 구장도\n빠짐없이',
    desc: '티켓부터 굿즈까지, 원정 구장 빙고',
    chips: ['지출 관리', '구장 빙고', '친구 피드'],
  },
];

export default function LoginScreen({ theme = 'light', onLoggedIn }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);

  const handleKakaoLogin = async () => {
    setLoading(true);
    try {
      const session = await signInWithKakao();
      if (session && onLoggedIn) {
        onLoggedIn(session);
      }
    } catch (err) {
      showAlert('로그인 실패', err.message || '카카오 로그인 중 문제가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const renderSlide = (slide, i, active) => (
    <View style={styles.slide}>
      <View style={styles.artWrap}>
        <View style={[styles.artBg, { backgroundColor: isDark ? '#171B22' : '#E8EDF6' }]} />
        <View style={[styles.artTile, { backgroundColor: isDark ? activeColors.brandRed : activeColors.brandNavy }]}>
          <Ionicons name={slide.icon} size={60} color="#FFFFFF" />
        </View>
        {active && slide.chips.map((chip, c) => (
          <FadeInUp key={chip} index={c} delay={120} style={[styles.chip, CHIP_POS[c], { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
            <View style={[styles.chipDot, { backgroundColor: c === 1 ? '#EE3224' : c === 2 ? '#F5B301' : ink }]} />
            <Text style={[styles.chipText, { color: activeColors.textBody }]}>{chip}</Text>
          </FadeInUp>
        ))}
      </View>
      <Text style={[styles.eyebrow, { color: activeColors.textMuted }]}>{slide.eyebrow}</Text>
      <Text style={[styles.title, { color: ink }]}>{slide.title}</Text>
      <Text style={[styles.desc, { color: activeColors.textMuted }]}>{slide.desc}</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: activeColors.bgBody }]}>
      <View style={styles.inner}>
        <Carousel pages={SLIDES} index={index} onIndexChange={setIndex} renderPage={renderSlide} />

        <View style={styles.footer}>
          <Dots count={SLIDES.length} index={index} color={ink} track={activeColors.borderColor} onSelect={setIndex} />
          <PressableScale
            style={[styles.kakaoBtn, loading && styles.kakaoBtnDisabled]}
            onPress={handleKakaoLogin}
            disabled={loading}
            accessibilityLabel="카카오로 시작하기"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#191919" />
            ) : (
              <>
                <Ionicons name="chatbubble" size={18} color="#191919" />
                <Text style={styles.kakaoBtnText}>카카오로 시작하기</Text>
              </>
            )}
          </PressableScale>
          <Text style={[styles.legal, { color: activeColors.textMuted }]}>로그인하면 이용약관과 개인정보처리방침에 동의하게 돼요.</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const CHIP_POS = [
  { top: 18, left: 6 },
  { top: 96, right: 0 },
  { bottom: 14, left: 30 },
];

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  artWrap: { width: 260, height: 240, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  artBg: { position: 'absolute', width: 220, height: 220, borderRadius: 110 },
  artTile: { width: 128, height: 128, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  chip: { position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  chipText: { fontSize: 13, fontWeight: '700' },
  eyebrow: { fontSize: 13, fontWeight: '700', marginBottom: 8 },
  title: { fontSize: 26, fontWeight: '900', lineHeight: 35, textAlign: 'center', letterSpacing: -0.5 },
  desc: { fontSize: 14, fontWeight: '500', marginTop: 10, textAlign: 'center' },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20, gap: 16 },
  kakaoBtn: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    height: 54,
    borderRadius: 14,
    backgroundColor: '#FEE500',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kakaoBtnDisabled: { opacity: 0.6 },
  kakaoBtnText: { color: '#191919', fontSize: 16, fontWeight: '800' },
  legal: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
});
