import React, { useState, useEffect } from 'react';
import {
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Linking,
  StyleSheet,
} from 'react-native';
import { Colors } from '../constants/Colors';
import useBack from '../hooks/useBack';
import { TEAM_COLORS } from '../constants/TeamData';
import { sectionLabelBase } from '../constants/sharedStyles';
import { showAlert } from '../utils/appAlert';
import { showRewardedAd } from '../utils/ads';
import { PREMIUM_ENABLED } from '../constants/devFlags';
import Ionicons from '@expo/vector-icons/Ionicons';
import Segmented from '../components/ui/Segmented';
import ScreenHeader from '../components/ui/ScreenHeader';
import LegalText from '../components/LegalText';
import { PRIVACY_TEXT, TERMS_TEXT } from '../constants/legal';
import { BUNDLED_NOTICES, hasUnread, loadNotices, markNoticesRead } from '../utils/notices';

const APP_VERSION = require('../app.json').expo.version;

// TEMP: premium upgrade isn't wired to a real IAP SDK yet - hide the upgrade
// row until that ships in a future update. Flip back to true (or delete this
// check) once it's ready. Ad-free below is a separate, already-shipped feature.

const AD_FREE_DURATION_MS = 24 * 60 * 60 * 1000;

const FEEDBACK_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScPzljP9QGuTgetY-wKZXqhwWrCK6yZlkhniD90er9Gcqajww/viewform?usp=publish-editor';

function formatRemaining(ms) {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}시간 ${minutes}분 남음`;
  return `${minutes}분 남음`;
}

const FAQ_ITEMS = [
  {
    q: '직관일지는 어떻게 작성하나요?',
    a: '경기 일정 탭에서 관람한 경기를 선택하거나, 일지 탭의 + 버튼을 눌러 새 직관일지를 작성할 수 있어요.',
  },
  {
    q: '기록한 데이터는 안전하게 보관되나요?',
    a: '로그인 후 작성한 직관일지, 지출 내역, 굿즈 정보는 서버에 저장되어 기기를 바꿔도 유지됩니다.',
  },
  {
    q: '마이팀이나 닉네임을 변경하고 싶어요.',
    a: '마이페이지 맨 위 프로필을 눌러 마이팀, 닉네임, 프로필 사진을 언제든 수정할 수 있어요.',
  },
  {
    q: '업적은 어떻게 달성하나요?',
    a: '직관 횟수, 승수, 연승 기록, 방문 경기장 수 등 직관일지 데이터를 기반으로 자동 계산되어 달성 시 마이페이지에 표시돼요.',
  },
];

const THEME_MODE_OPTIONS = [
  { key: 'system', label: '시스템', icon: 'phone-portrait-outline' },
  { key: 'light', label: '라이트', icon: 'sunny-outline' },
  { key: 'dark', label: '다크', icon: 'moon-outline' },
];

function getTeamColors(teamName) {
  const key = Object.keys(TEAM_COLORS).find((k) => TEAM_COLORS[k].name === teamName);
  return key ? TEAM_COLORS[key].colors.slice(0, 2) : [];
}


function SettingsRow({ icon, iconColor, label, value, onPress, textColor, showChevron = true }) {
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={onPress ? 0.6 : 1}
      disabled={!onPress}
    >
      <Ionicons name={icon} size={18} color={iconColor} style={styles.rowIcon} />
      <Text style={[styles.rowLabel, { color: textColor }]}>{label}</Text>
      {value ? <Text style={[styles.rowValue, { color: iconColor }]}>{value}</Text> : null}
      {onPress && showChevron ? (
        <Ionicons name="chevron-forward" size={16} color={iconColor} />
      ) : null}
    </TouchableOpacity>
  );
}

export default function SettingsScreen({
  theme = 'light',
  myTeam,
  onBack,
  onLogout,
  onWithdraw,
  themeMode = 'system',
  onSetThemeMode,
  customAccent,
  onSetCustomAccent,
  isPremium,
  onSetIsPremium,
  adFreeUntil,
  onSetAdFreeUntil,
}) {
  const activeColors = Colors[theme];
  const isDark = theme === 'dark';
  const [detailKey, setDetailKey] = useState(null);
  const [pendingAccent, setPendingAccent] = useState(customAccent || '');
  const [openFaqIndex, setOpenFaqIndex] = useState(null);
  const [notices, setNotices] = useState(BUNDLED_NOTICES);
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    let live = true;
    void loadNotices().then(async (list) => {
      const fresh = await hasUnread(list);
      if (live) { setNotices(list); setUnread(fresh); }
    });
    return () => { live = false; };
  }, []);

  const openNotices = () => {
    setUnread(false);
    void markNoticesRead(notices);
    setDetailKey('notices');
  };

  const teamColors = getTeamColors(myTeam);

  // Premium: 프리미엄 업그레이드 (placeholder for future in-app purchase). 하루
  // 광고 제거하기 is a real rewarded ad now (adFreeUntil/onSetAdFreeUntil are
  // lifted to App.js so the ad-free window can also gate banners on the main tabs).
  const [now, setNow] = useState(Date.now());
  const [adLoading, setAdLoading] = useState(false);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(tick);
  }, []);

  const isAdFreeActive = adFreeUntil > now;

  const handleWatchRewardedAd = async () => {
    setAdLoading(true);
    const earned = await showRewardedAd();
    setAdLoading(false);
    if (!earned) return;
    const base = Math.max(Date.now(), adFreeUntil);
    const next = base + AD_FREE_DURATION_MS;
    onSetAdFreeUntil(next);
    showAlert('광고 제거 완료', '24시간 동안 광고가 제거됩니다!');
  };

  // Real in-app purchase isn't wired up yet, so this simulates the purchase
  // flow directly - lets premium-gated limits (diary length, photo count) be
  // toggled and tested today (same pattern as the ad-free simulation above).
  const handleUpgradePress = () => {
    if (isPremium) {
      showAlert('프리미엄 해지', '프리미엄 구독을 해지하시겠어요?', [
        { text: '취소', style: 'cancel' },
        { text: '해지하기', style: 'destructive', onPress: () => onSetIsPremium(false) },
      ]);
    } else {
      showAlert('프리미엄 업그레이드', '프리미엄으로 업그레이드하시겠어요? 직관일지를 999자까지 쓰고 이미지를 10장까지 등록할 수 있어요.', [
        { text: '취소', style: 'cancel' },
        { text: '업그레이드', onPress: () => onSetIsPremium(true) },
      ]);
    }
  };

  const confirmLogout = () => {
    showAlert('로그아웃', '정말 로그아웃 하시겠어요?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: onLogout },
    ]);
  };

  const confirmWithdraw = () => {
    showAlert(
      '회원탈퇴',
      '탈퇴 시 직관일지, 지출 내역, 굿즈 등 모든 기록이 삭제되며 복구할 수 없습니다. 정말 탈퇴하시겠어요?',
      [
        { text: '취소', style: 'cancel' },
        { text: '탈퇴하기', style: 'destructive', onPress: onWithdraw },
      ]
    );
  };

  const openFeedbackForm = async () => {
    try {
      await Linking.openURL(FEEDBACK_FORM_URL);
    } catch {
      showAlert('페이지를 열 수 없어요', '잠시 후 다시 시도해주세요.');
    }
  };

  const DETAIL_CONTENT = {
    faq: {
      title: '자주 묻는 질문',
      render: () => (
        <>
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <View key={idx} style={[styles.faqItem, { borderColor: activeColors.borderColor }]}>
                <TouchableOpacity
                  style={styles.faqQRow}
                  onPress={() => setOpenFaqIndex(isOpen ? null : idx)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.faqQ, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>Q. {item.q}</Text>
                  <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={activeColors.textMuted} />
                </TouchableOpacity>
                {isOpen && (
                  <Text style={[styles.faqA, { color: activeColors.textBody }]}>A. {item.a}</Text>
                )}
              </View>
            );
          })}
        </>
      ),
    },
    notices: {
      title: '공지사항',
      render: () => notices.map((n) => (
        <View key={n.id} style={[styles.faqItem, { borderColor: activeColors.borderColor }]}>
          <Text style={[styles.rowValue, { color: activeColors.textMuted }]}>{n.date}</Text>
          <Text style={[styles.faqQ, { color: isDark ? '#ffffff' : activeColors.brandNavy }]}>{n.title}</Text>
          <Text style={[styles.faqA, { color: activeColors.textBody }]}>{n.body}</Text>
        </View>
      )),
    },
    terms: { title: '서비스 이용약관', render: () => <LegalText text={TERMS_TEXT} color={activeColors.textBody} /> },
    privacy: { title: '개인정보 처리방침', render: () => <LegalText text={PRIVACY_TEXT} color={activeColors.textBody} /> },
    customTheme: {
      title: '테마 색상',
      render: () => (
        <>

          <View style={styles.quickRow}>
            <TouchableOpacity
              style={[styles.quickBtn, { borderColor: activeColors.borderColor }, !pendingAccent && { borderColor: activeColors.brandNavy, borderWidth: 2 }]}
              onPress={() => setPendingAccent('')}
            >
              <View style={[styles.quickSwatch, styles.defaultSwatch]}>
                <View style={{ flex: 1, backgroundColor: '#001C48' }} />
                <View style={{ flex: 1, backgroundColor: '#EE3224' }} />
              </View>
              <Text style={[styles.quickBtnText, { color: activeColors.textBody }]}>기본</Text>
            </TouchableOpacity>

            {teamColors.length === 0 ? (
              <View style={[styles.quickBtn, styles.quickBtnDisabled, { borderColor: activeColors.borderColor }]}>
                <View style={[styles.quickSwatch, { backgroundColor: '#cccccc' }]} />
                <Text style={[styles.quickBtnText, { color: activeColors.textBody }]}>마이팀 미설정</Text>
              </View>
            ) : (
              teamColors.map((hex, idx) => (
                <TouchableOpacity
                  key={hex}
                  style={[
                    styles.quickBtn,
                    { borderColor: activeColors.borderColor },
                    pendingAccent === hex && { borderColor: activeColors.brandNavy, borderWidth: 2 },
                  ]}
                  onPress={() => setPendingAccent(hex)}
                >
                  <View style={[styles.quickSwatch, { backgroundColor: hex }]} />
                  <Text style={[styles.quickBtnText, { color: activeColors.textBody }]}>
                    팀 컬러 {idx + 1}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>

          <TouchableOpacity
            style={[styles.applyBtn, { backgroundColor: activeColors.brandNavy }]}
            onPress={() => {
              onSetCustomAccent(pendingAccent);
              setDetailKey(null);
            }}
          >
            <Text style={styles.applyBtnText}>적용</Text>
          </TouchableOpacity>
        </>
      ),
    },
  };

  useBack(!!detailKey, () => setDetailKey(null));

  if (detailKey) {
    const detail = DETAIL_CONTENT[detailKey];
    return (
      <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
        <ScreenHeader theme={theme} title={detail.title} onBack={() => setDetailKey(null)} />
        <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">{detail.render()}</ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader theme={theme} title="설정" onBack={onBack} />

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>테마</Text>
        <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
          <View style={styles.themeModeBlock}>
            <Text style={[styles.themeModeLabel, { color: activeColors.textBody }]}>화면 모드</Text>
            <Segmented
              options={THEME_MODE_OPTIONS}
              value={themeMode}
              onChange={onSetThemeMode}
              colors={{ track: activeColors.bgTag, marker: activeColors.bgCard, on: isDark ? '#ffffff' : activeColors.brandNavy, off: activeColors.textMuted }}
            />
          </View>
          <View style={[styles.divider, { marginLeft: 0, backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="color-palette-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="테마 색상"
            onPress={() => setDetailKey('customTheme')}
          />
        </View>

        {PREMIUM_ENABLED && (
          <>
            <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>프리미엄</Text>
            <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              <SettingsRow
                icon="diamond-outline"
                iconColor="#FBC02D"
                textColor={activeColors.textBody}
                label={isPremium ? '프리미엄 이용 중' : '프리미엄 업그레이드'}
                value={isPremium ? '해지하기' : '업그레이드'}
                onPress={handleUpgradePress}
              />
            </View>
          </>
        )}

        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>광고</Text>
        <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
          <SettingsRow
            icon={isAdFreeActive ? 'checkmark-circle-outline' : (adLoading ? 'hourglass-outline' : 'play-circle-outline')}
            iconColor={isAdFreeActive ? '#10B981' : activeColors.textMuted}
            textColor={activeColors.textBody}
            label={adLoading ? '광고 불러오는 중...' : '하루 광고 제거'}
            value={isAdFreeActive ? formatRemaining(adFreeUntil - now) : null}
            onPress={isAdFreeActive || adLoading ? undefined : handleWatchRewardedAd}
            showChevron={!isAdFreeActive}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>정보</Text>
        <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
          <SettingsRow
            icon="megaphone-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="공지사항"
            value={unread ? '새 공지' : ''}
            onPress={openNotices}
          />
          <View style={[styles.divider, { backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="help-circle-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="자주 묻는 질문"
            onPress={() => setDetailKey('faq')}
          />
          <View style={[styles.divider, { backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="information-circle-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="버전"
            value={`v${APP_VERSION}`}
          />
          <View style={[styles.divider, { backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="document-text-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="서비스 이용약관"
            onPress={() => setDetailKey('terms')}
          />
          <View style={[styles.divider, { backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="shield-checkmark-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="개인정보 처리방침"
            onPress={() => setDetailKey('privacy')}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>지원</Text>
        <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
          <SettingsRow
            icon="chatbubble-ellipses-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="의견 보내기"
            onPress={openFeedbackForm}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: activeColors.textMuted }]}>계정</Text>
        <View style={[styles.sectionCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
          <SettingsRow
            icon="log-out-outline"
            iconColor={activeColors.textMuted}
            textColor={activeColors.textBody}
            label="로그아웃"
            onPress={confirmLogout}
          />
          <View style={[styles.divider, { backgroundColor: activeColors.borderColor }]} />
          <SettingsRow
            icon="person-remove-outline"
            iconColor="#EE3224"
            textColor="#EE3224"
            label="회원탈퇴"
            onPress={confirmWithdraw}
            showChevron={false}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionLabel: {
    ...sectionLabelBase,
    marginBottom: 8,
    marginTop: 4,
    marginLeft: 4,
  },
  sectionCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    marginBottom: 24,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 10,
  },
  rowIcon: {
    width: 20,
  },
  rowLabel: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
  },
  rowValue: {
    fontSize: 12.5,
    fontWeight: '700',
    marginRight: 4,
  },
  divider: {
    height: 1,
    marginLeft: 44,
  },
  faqItem: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  faqQRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  faqQ: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '900',
  },
  faqA: {
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 19,
    marginTop: 10,
  },
  themeModeBlock: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  themeModeLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quickBtn: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  quickBtnDisabled: {
    opacity: 0.4,
  },
  quickSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  defaultSwatch: {
    borderWidth: 0,
  },
  quickBtnText: {
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  applyBtn: {
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  applyBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
});
