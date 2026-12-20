import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { Radius } from '../constants/theme';
import { showAlert } from '../utils/appAlert';
import { reportUser, blockUser, REPORT_REASONS } from '../utils/api';
import KeyboardSpace from './KeyboardSpace';

// Report or block another user, from their profile, one of their diary
// entries (logId), or a friend request they sent. Opens on a short menu;
// 신고하기 moves to the reasons. Alerts open only after this sheet has closed,
// so two modals never stack (see RewardSheet).
const MAX_DETAIL = 500;

const FAILED = {
  too_many: '오늘은 신고를 더 보낼 수 없어요. 내일 다시 시도해주세요.',
  network: '인터넷 연결을 확인하고 다시 시도해주세요.',
};

export default function SafetySheet({ visible, theme = 'light', target, logId = null, onClose, onBlocked }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const [step, setStep] = useState('menu'); // menu | report
  const [reason, setReason] = useState(null);
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStep('menu');
    setReason(null);
    setDetail('');
    setBusy(false);
  }, [visible]);

  if (!visible || !target) return null;
  const name = target.nickname || '이 사용자';

  // Close first; the alert follows once the sheet is gone.
  const closeThen = (fn) => {
    onClose();
    setTimeout(fn, 250);
  };

  const block = async () => {
    const result = await blockUser(target.id);
    if (result.ok) {
      showAlert('차단했어요', `${name}님과의 친구 관계가 끊겼어요. 차단은 친구 화면 아래에서 풀 수 있어요.`);
      onBlocked?.(target);
    } else {
      showAlert('차단하지 못했어요', FAILED[result.code] || '잠시 후 다시 시도해주세요.');
    }
  };

  const confirmBlock = () => closeThen(() => {
    showAlert(
      `${name}님을 차단할까요?`,
      '친구 관계와 친구 요청이 끊기고, 서로 친구코드로 찾거나 요청을 보낼 수 없어요.',
      [
        { text: '취소', style: 'cancel' },
        { text: '차단', style: 'destructive', onPress: block },
      ],
    );
  });

  const submitReport = async () => {
    if (!reason || busy) return;
    setBusy(true);
    const result = await reportUser(target.id, logId, reason, detail.trim());
    setBusy(false);
    if (!result.ok) {
      closeThen(() => showAlert('신고하지 못했어요', FAILED[result.code] || '잠시 후 다시 시도해주세요.'));
      return;
    }
    closeThen(() => showAlert(
      '신고했어요',
      '운영팀이 내용을 확인하고 조치할게요. 이 사용자를 차단할까요?',
      [
        { text: '닫기', style: 'cancel' },
        { text: '차단', style: 'destructive', onPress: block },
      ],
    ));
  };

  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <KeyboardSpace>
        <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="닫기" />
        <View style={[styles.sheet, { backgroundColor: colors.bgCard }]} accessibilityViewIsModal>
          <View style={[styles.grab, { backgroundColor: colors.borderColor }]} />

          {step === 'menu' ? (
            <>
              <Text style={[styles.title, { color: ink }]} numberOfLines={1}>{name}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.menuRow, { borderColor: colors.borderColor }]}
                onPress={() => setStep('report')}
                activeOpacity={0.7}
              >
                <Ionicons name="flag-outline" size={19} color={colors.textBody} />
                <Text style={[styles.menuText, { color: colors.textBody }]}>
                  {logId ? '이 일지 신고하기' : '신고하기'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.menuRow, { borderColor: colors.borderColor }]}
                onPress={confirmBlock}
                activeOpacity={0.7}
              >
                <Ionicons name="ban-outline" size={19} color="#EE3224" />
                <Text style={[styles.menuText, { color: '#EE3224' }]}>차단하기</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" style={styles.cancel} onPress={onClose} activeOpacity={0.7}>
                <Text style={[styles.cancelText, { color: colors.textMuted }]}>취소</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: ink }]}>신고 사유를 골라주세요</Text>
              <Text style={[styles.sub, { color: colors.textMuted }]}>
                {logId ? `${name}님의 일지를` : `${name}님을`} 신고해요. 신고한 사실은 상대에게 알리지 않아요.
              </Text>
              {REPORT_REASONS.map((r) => {
                const on = reason === r.key;
                return (
                  <TouchableOpacity
                    key={r.key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={styles.reasonRow}
                    onPress={() => setReason(r.key)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name={on ? 'radio-button-on' : 'radio-button-off'}
                      size={20}
                      color={on ? ink : colors.textMuted}
                    />
                    <Text style={[styles.reasonText, { color: colors.textBody }]}>{r.label}</Text>
                  </TouchableOpacity>
                );
              })}
              <TextInput
                style={[styles.detail, { backgroundColor: colors.bgInput, borderColor: colors.borderColor, color: colors.textBody }]}
                placeholder="자세한 내용 (선택)"
                placeholderTextColor={colors.textMuted}
                value={detail}
                onChangeText={setDetail}
                maxLength={MAX_DETAIL}
                multiline
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: !reason || busy }}
                style={[styles.submit, { backgroundColor: ink, opacity: reason ? 1 : 0.4 }]}
                onPress={submitReport}
                disabled={!reason || busy}
                activeOpacity={0.8}
              >
                {busy
                  ? <ActivityIndicator size="small" color={isDark ? '#0B1F45' : '#FFFFFF'} />
                  : <Text style={[styles.submitText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>신고하기</Text>}
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardSpace>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 18, 46, 0.5)' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    borderTopLeftRadius: Radius.sheet, borderTopRightRadius: Radius.sheet,
    paddingHorizontal: 22, paddingTop: 10, paddingBottom: 28,
  },
  grab: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '900', marginBottom: 6 },
  sub: { fontSize: 12.5, fontWeight: '600', lineHeight: 18, marginBottom: 8 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 54, borderBottomWidth: 1 },
  menuText: { fontSize: 15, fontWeight: '800' },
  cancel: { height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  cancelText: { fontSize: 14, fontWeight: '800' },
  reasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  reasonText: { fontSize: 14, fontWeight: '700' },
  detail: {
    minHeight: 72, maxHeight: 140, borderWidth: 1.5, borderRadius: Radius.md,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, fontWeight: '600',
    textAlignVertical: 'top', marginTop: 8,
  },
  submit: { height: 52, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  submitText: { fontSize: 15, fontWeight: '900' },
});
