import React, { useState } from 'react';
import {
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../constants/Colors';
import { LEAGUE_TEAMS, leagueOf } from '../constants/TeamData';
import TeamBadge from '../components/TeamBadge';
import { showAlert } from '../utils/appAlert';
import { reportError } from '../utils/reportError';
import { showInterstitialAd } from '../utils/ads';
import Ionicons from '@expo/vector-icons/Ionicons';
import Segmented from '../components/ui/Segmented';
import ScreenHeader, { headerAction } from '../components/ui/ScreenHeader';

export default function ProfileEditScreen({
  theme = 'light',
  nickname,
  myTeam,
  avatarUrl,
  onBack,
  onSave,
}) {
  const activeColors = Colors[theme];

  const [localNickname, setLocalNickname] = useState(nickname || '');
  const [avatarUri, setAvatarUri] = useState(avatarUrl || '');
  const [tempSelectedTeam, setTempSelectedTeam] = useState(myTeam || '');
  const [activeDivision, setActiveDivision] = useState(leagueOf(myTeam) === 'K2' ? 'k2' : 'k1');

  const pickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (e) {
      reportError(e, { where: 'avatar picker' });
      showAlert('이미지를 불러오지 못했어요', '잠시 후 다시 시도해 주세요.');
    }
  };

  const handleTeamClick = (teamName) => {
    setTempSelectedTeam(tempSelectedTeam === teamName ? '' : teamName);
  };

  const handleSave = () => {
    if (!localNickname.trim()) {
      showAlert('알림', '닉네임을 입력해 주세요.');
      return;
    }
    if (!tempSelectedTeam) {
      showAlert('알림', '응원하는 마이팀을 선택해 주세요.');
      return;
    }
    const name = localNickname.trim();
    const save = () => onSave({ nickname: name, avatar: avatarUri, myTeam: tempSelectedTeam });
    // A new photo alone needs no question.
    const changes = [
      name !== (nickname || '') && ['닉네임', nickname, name],
      tempSelectedTeam !== (myTeam || '') && ['마이팀', myTeam, tempSelectedTeam],
    ].filter(Boolean);
    if (changes.length === 0) { save(); return; }
    showAlert(
      `${changes.map(([what]) => what).join('과 ')}을 바꿀까요?`,
      changes.map(([, from, to]) => (from ? `${from} → ${to}` : to)).join('\n'),
      [
        { text: '취소', style: 'cancel' },
        // 닉네임이나 마이팀을 실제로 바꿀 때만 전면광고 - 사진만 바꾸는 저장까지 광고를 끼우면 과함
        { text: '바꾸기', onPress: async () => { await showInterstitialAd(); save(); } },
      ],
    );
  };

  const renderTeamCard = (teamName) => {
    const isSelected = tempSelectedTeam === teamName;

    return (
      <TouchableOpacity
        key={teamName}
        style={[
          styles.teamCard,
          { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor },
          isSelected && styles.cardMyTeam,
        ]}
        onPress={() => handleTeamClick(teamName)}
        activeOpacity={0.7}
      >
        <TeamBadge teamName={teamName} size={22} />
        <Text style={[styles.teamNameText, { color: activeColors.textBody }]} numberOfLines={1}>
          {teamName}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      <ScreenHeader
        theme={theme}
        title="프로필 수정"
        onBack={onBack}
        right={(
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="저장" onPress={handleSave} style={headerAction} activeOpacity={0.7}>
            <Text style={[styles.headerSaveText, { color: activeColors.brandRed }]}>저장</Text>
          </TouchableOpacity>
        )}
      />

      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 선택" onPress={pickAvatar} activeOpacity={0.8} style={styles.avatarTouch}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: activeColors.bgTag, borderColor: activeColors.borderColor }]}>
              <Ionicons name="camera-outline" size={26} color={activeColors.textMuted} />
            </View>
          )}
          <View style={[styles.avatarEditBadge, { backgroundColor: activeColors.brandRed }]}>
            <Ionicons name="camera" size={12} color="#ffffff" />
          </View>
        </TouchableOpacity>

        <Text style={[styles.label, { color: activeColors.textBody }]}>닉네임</Text>
        <TextInput
          autoCorrect={false}
          autoCapitalize="none"
          style={[styles.input, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
          accessibilityLabel="닉네임"
          value={localNickname}
          onChangeText={setLocalNickname}
          maxLength={12}
        />

        <Text style={[styles.label, { color: activeColors.textBody }]}>
          마이팀
        </Text>

        <Segmented
          options={[{ key: 'k1', label: 'K리그1' }, { key: 'k2', label: 'K리그2' }]}
          value={activeDivision}
          onChange={setActiveDivision}
          colors={{ track: activeColors.bgTag, marker: activeColors.bgCard, on: activeColors.textBody, off: activeColors.textMuted }}
        />

        <View style={styles.grid}>
          {(activeDivision === 'k1' ? LEAGUE_TEAMS.K1 : LEAGUE_TEAMS.K2).map((name) => renderTeamCard(name))}
          {/* Fills the last row, so two clubs do not drift apart. */}
          <View style={styles.gridFill} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerSaveText: {
    fontSize: 13.5,
    fontWeight: '900',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  avatarTouch: {
    width: 84,
    height: 84,
    alignSelf: 'center',
    position: 'relative',
    marginTop: 8,
  },
  avatarImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
  },
  avatarPlaceholder: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  input: {
    height: 46,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 24,
  },
  gridFill: { width: '31%' },
  grid: {
    marginTop: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  teamCard: {
    width: '31%',
    borderWidth: 1.5,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  teamNameText: {
    fontSize: 9.5,
    fontWeight: '800',
    marginTop: 6,
    textAlign: 'center',
    width: '100%',
  },
  cardMyTeam: {
    borderColor: '#EE3224',
    borderWidth: 2,
  },
});
