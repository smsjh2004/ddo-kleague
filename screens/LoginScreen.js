import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  Image,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../constants/Colors';
import { signInWithApple, signInWithGoogle, signInWithKakao } from '../utils/auth';
import { AppleButton, HAS_APPLE_LOGIN } from '../utils/appleAuth';
import { showAlert } from '../utils/appAlert';
import Ionicons from '@expo/vector-icons/Ionicons';
import Carousel, { Dots } from '../components/ui/Carousel';
import { Bubble, ScheduleShowcase, DiaryShowcase, AnalysisShowcase, WalletShowcase, BingoShowcase } from '../components/ui/LoginShowcase';
import GoogleMark from '../components/ui/GoogleMark';
import PressableScale from '../components/ui/PressableScale';
import FadeInUp from '../components/ui/FadeInUp';
import ConsentSheet from '../components/ConsentSheet';
import { rememberConsent } from '../utils/consent';

// iOS cannot open a login sheet while the consent sheet is closing.
const sheetClosed = () => new Promise((resolve) => { setTimeout(resolve, Platform.OS === 'ios' ? 600 : 0); });

const SIGN_IN = { kakao: signInWithKakao, google: signInWithGoogle, apple: signInWithApple };

// Feature intro shown before login: a caption bubble over a real-screen
// showcase, swiped through, with the login buttons always available below.
const SLIDES = [
  { brand: true },
  { Showcase: ScheduleShowcase, text: '내 팀 경기와 홈·원정을 달력에서 한눈에.\n다녀온 경기는 바로 일지로 남겨요.' },
  { Showcase: DiaryShowcase, text: '사진, 스코어, 별점, 한 줄 평으로\n그날의 직관을 기록해요.' },
  { Showcase: AnalysisShowcase, text: '내가 가면 이기는지 승률로 확인하고\n승리 메이트도 찾아봐요.' },
  { Showcase: WalletShowcase, text: '티켓부터 굿즈까지 경기별로 모아\n이번 달 직관 비용을 확인해요.' },
  { Showcase: BingoShowcase, text: '일지에 적은 경기장마다 도장이 찍혀요.\n원정 구장 빙고를 채워 보세요.' },
];

export default function LoginScreen({ theme = 'light', onLoggedIn }) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : activeColors.brandNavy;
  const [loading, setLoading] = useState(false);
  const [provider, setProvider] = useState('kakao');
  const [index, setIndex] = useState(0);

  const [asking, setAsking] = useState(false);

  const ask = (next) => {
    setProvider(next);
    setAsking(true);
  };

  const handleLogin = async () => {
    setAsking(false);
    setLoading(true);
    try {
      await rememberConsent();
      await sheetClosed();
      const session = await SIGN_IN[provider]();
      if (session && onLoggedIn) {
        onLoggedIn(session);
      }
    } catch (err) {
      showAlert('로그인하지 못했어요', err.message || '잠시 후 다시 시도해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  const showcaseColors = {
    ...activeColors,
    ink,
    accent: isDark ? activeColors.brandRed : activeColors.brandNavy,
    surface: isDark ? '#222833' : activeColors.brandNavy,
  };

  const renderSlide = ({ brand, Showcase, text }, i, active) => (brand ? (
    // First slide: just the app mark and name.
    <View style={styles.slide}>
      <FadeInUp distance={20}>
        <Image source={require('../assets/icon.png')} style={styles.logo} accessibilityLabel="또직관 로고" />
      </FadeInUp>
      <FadeInUp delay={120} distance={12} style={styles.brandText}>
        <Text style={[styles.brandName, { color: ink }]}>또직관</Text>
        <Text style={[styles.brandTagline, { color: activeColors.textMuted }]}>K리그 직관 기록</Text>
      </FadeInUp>
    </View>
  ) : (
    <View style={styles.slide}>
      <Bubble text={text} />
      <Showcase colors={showcaseColors} active={active} />
    </View>
  ));

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: activeColors.bgBody }]}>
      <View style={styles.inner}>
        <Carousel pages={SLIDES} index={index} onIndexChange={setIndex} renderPage={renderSlide} />

        <View style={styles.footer}>
          <Dots count={SLIDES.length} index={index} color={ink} track={activeColors.borderColor} onSelect={setIndex} />
          <PressableScale
            style={[styles.loginBtn, styles.kakaoBtn, loading && styles.disabled]}
            onPress={() => ask('kakao')}
            disabled={loading}
            accessibilityLabel="카카오로 시작하기"
          >
            {loading && provider === 'kakao' ? (
              <ActivityIndicator size="small" color="#191919" />
            ) : (
              <>
                <Ionicons name="chatbubble" size={18} color="#191919" />
                <Text style={styles.loginText}>카카오로 시작하기</Text>
              </>
            )}
          </PressableScale>
          <PressableScale
            style={[styles.loginBtn, styles.googleBtn, loading && styles.disabled]}
            onPress={() => ask('google')}
            disabled={loading}
            accessibilityLabel="Google로 계속하기"
          >
            {loading && provider === 'google' ? (
              <ActivityIndicator size="small" color="#1F1F1F" />
            ) : (
              <>
                <GoogleMark />
                <Text style={styles.loginText}>Google로 계속하기</Text>
              </>
            )}
          </PressableScale>
          {HAS_APPLE_LOGIN && (
            <View style={loading && styles.disabled} pointerEvents={loading ? 'none' : 'auto'}>
              <AppleButton dark={isDark} radius={styles.loginBtn.borderRadius} style={styles.appleBtn} onPress={() => ask('apple')} />
            </View>
          )}
          <Text style={[styles.legal, { color: activeColors.textMuted }]}>만 14세 이상만 이용할 수 있어요. 약관은 다음 단계에서 확인해요.</Text>
        </View>
      </View>
      <ConsentSheet theme={theme} provider={provider} visible={asking} onClose={() => setAsking(false)} onAgree={handleLogin} />
    </SafeAreaView>
  );
}


const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  inner: { flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  logo: { width: 132, height: 132, borderRadius: 32 },
  brandText: { alignItems: 'center', marginTop: 24, gap: 6 },
  brandName: { fontSize: 34, fontWeight: '900', letterSpacing: -0.5 },
  brandTagline: { fontSize: 15, fontWeight: '600' },
  slide: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 20, gap: 16 },
  loginBtn: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kakaoBtn: { backgroundColor: '#FEE500' },
  googleBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#747775' },
  appleBtn: { width: '100%', height: 54 },
  disabled: { opacity: 0.6 },
  loginText: { color: '#191919', fontSize: 16, fontWeight: '800' },
  legal: { fontSize: 11, fontWeight: '500', textAlign: 'center' },
});
