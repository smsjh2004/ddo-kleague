import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
} from 'react-native';
import { newId } from '../utils/ids';
import Modal from '../components/ui/AppModal';
import * as ImagePicker from 'expo-image-picker';
import BottomInset from '../components/BottomInset';
import KeyboardSpace from '../components/KeyboardSpace';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import { showAlert } from '../utils/appAlert';
import { reportError } from '../utils/reportError';
import Ionicons from '@expo/vector-icons/Ionicons';

const CATEGORIES = [
  { key: 'jersey', label: '유니폼', emoji: '👕' },
  { key: 'muffler', label: '머플러', emoji: '🧣' },
  { key: 'etc', label: '기타', emoji: '🎽' },
];

export default function GoodsModal({
  visible,
  onClose,
  theme = 'light',
  editingGoods,
  onSave,
}) {
  const activeColors = Colors[theme];
  const [name, setName] = useState('');
  const [category, setCategory] = useState('jersey');
  const [photoUri, setPhotoUri] = useState(null);

  useEffect(() => {
    if (!visible) return;
    if (editingGoods) {
      setName(editingGoods.name || '');
      setCategory(editingGoods.category || 'jersey');
      setPhotoUri(editingGoods.photo_url || null);
    } else {
      setName('');
      setCategory('jersey');
      setPhotoUri(null);
    }
  }, [visible, editingGoods]);

  const pickPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch (e) {
      reportError(e, { where: 'goods photo picker' });
      showAlert('이미지를 불러오지 못했어요', '잠시 후 다시 시도해 주세요.');
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      showAlert('알림', '굿즈 이름을 입력해 주세요.');
      return;
    }
    const goodsItem = {
      id: editingGoods ? editingGoods.id : newId('goods-'),
      name: name.trim(),
      category,
      photoUrl: photoUri,
    };
    onSave(goodsItem);
  };

  return (
    <Modal animationType="slide" transparent={true} visible={visible} onRequestClose={onClose}>
      <KeyboardSpace padsBottomInset style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: activeColors.bgApp }]}>
          <ScrollView contentContainerStyle={{ paddingBottom: 20 }} keyboardShouldPersistTaps="handled">
            <Text style={[styles.title, { color: activeColors.brandNavy }]}>
              {editingGoods ? '굿즈 수정' : '굿즈 등록'}
            </Text>

            <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 선택" onPress={pickPhoto} style={styles.photoTouch} activeOpacity={0.8}>
              {photoUri ? (
                <Image source={{ uri: photoUri }} style={styles.photo} />
              ) : (
                <View style={[styles.photo, styles.photoPlaceholder, { backgroundColor: activeColors.bgTag, borderColor: activeColors.borderColor }]}>
                  <Ionicons name="camera-outline" size={24} color={activeColors.textMuted} />
                </View>
              )}
            </TouchableOpacity>

            <Text style={[styles.label, { color: activeColors.textBody }]}>이름</Text>
            <TextInput
              autoCorrect={false}
              style={[styles.input, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
              accessibilityLabel="굿즈 이름"
              placeholderTextColor={activeColors.textMuted}
              value={name}
              onChangeText={setName}
            />

            <Text style={[styles.label, { color: activeColors.textBody }]}>종류</Text>
            <View style={styles.categoryRow}>
              {CATEGORIES.map((c) => {
                const isActive = category === c.key;
                return (
                  <TouchableOpacity
                    key={c.key}
                    style={[
                      styles.categoryChip,
                      { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgTag },
                      isActive && { borderColor: activeColors.brandRed, backgroundColor: 'rgba(238,50,36,0.08)' },
                    ]}
                    onPress={() => setCategory(c.key)}
                  >
                    <Text style={{ color: isActive ? activeColors.brandRed : activeColors.textBody, fontSize: 12, fontWeight: '800' }}>
                      {c.emoji} {c.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.actionsRow}>
              <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: activeColors.bgTag }]} onPress={onClose}>
                <Text style={[styles.cancelBtnText, { color: activeColors.textBody }]}>취소</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: activeColors.brandNavy }]} onPress={handleSave}>
                <Text style={styles.saveBtnText}>저장</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
          <BottomInset />
        </View>
      </KeyboardSpace>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    ...webContentWidth,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    paddingBottom: 35,
    maxHeight: '85%',
  },
  title: {
    fontSize: 16,
    fontWeight: '900',
    alignSelf: 'center',
    marginBottom: 16,
  },
  photoTouch: {
    alignSelf: 'center',
    marginBottom: 18,
  },
  photo: {
    width: 88,
    height: 88,
    borderRadius: 12,
  },
  photoPlaceholder: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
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
    marginBottom: 16,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  categoryChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1.5,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  saveBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
});
