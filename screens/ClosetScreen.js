import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import CharacterAvatar, { SvgIcon } from '../components/CharacterAvatar';
import { PointChip } from '../components/CharacterCard';
import { showAlert } from '../utils/appAlert';
import { haptic } from '../utils/motion';
import {
  ANIMALS, SLOTS, MARKING, itemStatus, buyItem, buyMarking, setMarking, toggleEquip, lookFor, cleanMarking,
} from '../utils/characterPoints';
import {
  characterSvg, jerseyIconSvg, scarfIconSvg, hatIconSvg, backgroundIconSvg, cheerIconSvg, headbandIconSvg,
} from '../utils/characterArt';

const iconFor = (item, name) => {
  if (item.slot === 'jersey') return jerseyIconSvg(item.jersey, `ci_${item.id}`);
  if (item.slot === 'scarf') return scarfIconSvg(item.colors);
  if (item.slot === 'hat') return item.style === 'band' ? headbandIconSvg(item.colors, name) : hatIconSvg(item.colors);
  if (item.slot === 'cheer') return cheerIconSvg(item.cheer, item.colors, name);
  return backgroundIconSvg(item.bg);
};

// 최애 마킹: buy once, then type the player's name and number.
function MarkingEditor({ closet, balance, onChange, colors, ink, isDark }) {
  const owned = closet.owned.includes(MARKING.id);
  const [name, setName] = useState(closet.marking?.name || '');
  const [number, setNumber] = useState(closet.marking?.number || '');
  useEffect(() => {
    setName(closet.marking?.name || '');
    setNumber(closet.marking?.number || '');
  }, [closet.marking?.name, closet.marking?.number]);

  const save = () => {
    const next = cleanMarking({ name, number });
    setName(next.name);
    setNumber(next.number);
    if (next.name !== (closet.marking?.name || '') || next.number !== (closet.marking?.number || '')) {
      onChange(setMarking(closet, next));
    }
  };

  const buy = () => {
    if (balance < MARKING.price) {
      showAlert('포인트가 모자라요', `${MARKING.price.toLocaleString()}P가 필요해요. 직관일지를 쓰면 포인트가 쌓여요.`);
      return;
    }
    showAlert(MARKING.name, `${MARKING.price.toLocaleString()}P로 마킹을 열까요? 한 번 열면 이름과 번호는 언제든 바꿀 수 있어요.`, [
      { text: '취소', style: 'cancel' },
      { text: '열기', onPress: () => { const r = buyMarking(closet, balance); if (r.ok) { haptic.success(); onChange(r.closet); } } },
    ]);
  };

  const box = [styles.markCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }];
  if (!owned) {
    return (
      <TouchableOpacity style={box} onPress={buy} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={`최애 마킹 열기, ${MARKING.price}P`}>
        <View style={[styles.markBadge, { backgroundColor: colors.bgTag }]}><Text style={[styles.markBadgeText, { color: ink }]}>9</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.markTitle, { color: ink }]}>최애 마킹</Text>
          <Text style={[styles.markSub, { color: colors.textMuted }]}>좋아하는 선수의 이름과 등번호를 새겨요</Text>
        </View>
        <Text style={[styles.markPrice, { color: balance < MARKING.price ? colors.textMuted : ink }]}>{MARKING.price}P</Text>
      </TouchableOpacity>
    );
  }
  const input = [styles.markInput, { color: colors.textBody, borderColor: colors.borderColor, backgroundColor: isDark ? '#11151C' : '#F7F8FA' }];
  return (
    <View style={box}>
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={[styles.markTitle, { color: ink }]}>최애 마킹</Text>
        <View style={styles.markRow}>
          <TextInput
            value={name}
            onChangeText={setName}
            onEndEditing={save}
            onSubmitEditing={save}
            maxLength={6}
            placeholder="선수 이름"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            style={[input, { flex: 1 }]}
            accessibilityLabel="마킹 이름, 6자까지"
          />
          <TextInput
            value={number}
            onChangeText={(t) => setNumber(t.replace(/[^0-9]/g, ''))}
            onEndEditing={save}
            onSubmitEditing={save}
            maxLength={2}
            keyboardType="number-pad"
            placeholder="번호"
            placeholderTextColor={colors.textMuted}
            returnKeyType="done"
            style={[input, { width: 72, textAlign: 'center' }]}
            accessibilityLabel="등번호, 0부터 99"
          />
        </View>
        <Text style={[styles.markSub, { color: colors.textMuted }]}>번호는 유니폼에, 이름은 머리띠·슬로건 타월에 들어가요</Text>
      </View>
    </View>
  );
}

// 옷장: pick an animal (free), then buy or wear items with points. Kept
// separate from 굿즈 보관함, which records real merchandise.
export default function ClosetScreen({ theme = 'light', character, myTeam, onBack }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const { closet, setCloset, catalog, balance, level, mood } = character;
  const [slot, setSlot] = useState('jersey');
  const { width } = useWindowDimensions();
  const cell = Math.floor((Math.min(width, 480) - 32 - 2 * 10) / 3);

  const look = useMemo(() => lookFor(closet, catalog, myTeam), [closet, catalog, myTeam]);
  const items = catalog.filter((i) => i.slot === slot);
  const markName = look.marking?.name || '';
  const icons = useMemo(() => Object.fromEntries(catalog.map((i) => [i.id, iconFor(i, markName)])), [catalog, markName]);
  const animalIcons = useMemo(
    () => Object.fromEntries(ANIMALS.map((a) => [a.key, characterSvg({ animal: a.key, jersey: look.jersey, idPrefix: `pick_${a.key}` })])),
    [look.jersey]
  );
  const currentAnimal = look.animal;

  const onItem = (item) => {
    const status = itemStatus(item, closet, balance, level.level);
    if (status === 'owned' || status === 'equipped') {
      haptic.light();
      setCloset(toggleEquip(closet, item));
      return;
    }
    if (status === 'locked') {
      showAlert('아직 잠겨 있어요', `Lv.${item.level}이 되면 무료로 받을 수 있어요.`);
      return;
    }
    if (status === 'short') {
      showAlert('포인트가 모자라요', `${item.price.toLocaleString()}P가 필요해요. 직관일지를 쓰면 포인트가 쌓여요.`);
      return;
    }
    const label = item.price > 0 ? `${item.price.toLocaleString()}P로 사서 바로 입을까요?` : '무료로 받아서 바로 입을까요?';
    showAlert(item.name, label, [
      { text: '취소', style: 'cancel' },
      {
        text: item.price > 0 ? '사기' : '받기',
        onPress: () => {
          const r = buyItem(closet, item, balance, level.level);
          if (r.ok) { haptic.success(); setCloset(r.closet); }
        },
      },
    ]);
  };

  const statusLabel = (item, status) => {
    if (status === 'equipped') return { text: '착용 중', color: colors.accent };
    if (status === 'owned') return { text: '보유', color: colors.textMuted };
    if (status === 'locked') return { text: `Lv.${item.level}`, color: colors.textMuted, icon: 'lock-closed' };
    if (item.price === 0) return { text: '무료', color: ink };
    return { text: `${item.price.toLocaleString()}P`, color: status === 'short' ? colors.textMuted : ink };
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bgBody }}>
      <View style={[styles.header, { backgroundColor: colors.bgApp }]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="뒤로 가기" onPress={onBack} style={styles.headerBtn} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color={colors.textBody} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: isDark ? '#ffffff' : colors.brandNavy }]}>옷장</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.stage, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <View style={styles.stageChip}><PointChip value={balance} dark={isDark} /></View>
          <CharacterAvatar look={look} mood={mood.mood} rain={mood.rain} size={170} />
        </View>

        <Text style={[styles.section, { color: ink }]}>캐릭터</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.animalRow}>
          {ANIMALS.map((a) => {
            const on = a.key === currentAnimal;
            return (
              <TouchableOpacity
                key={a.key}
                onPress={() => { haptic.light(); setCloset({ ...closet, animal: a.key, updatedAt: Date.now() }); }}
                style={[styles.animal, { backgroundColor: colors.bgCard, borderColor: on ? ink : colors.borderColor, borderWidth: on ? 2 : 1 }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${a.name}, ${a.persona}`}
              >
                <SvgIcon xml={animalIcons[a.key]} size={58} />
                <Text style={[styles.animalName, { color: ink }]}>{a.name}</Text>
                <Text style={[styles.animalPersona, { color: colors.textMuted }]}>{a.persona}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.chips}>
          {SLOTS.map((s) => {
            const on = s.key === slot;
            return (
              <TouchableOpacity
                key={s.key}
                onPress={() => setSlot(s.key)}
                style={[styles.chip, { backgroundColor: on ? ink : colors.bgCard, borderColor: on ? ink : colors.borderColor }]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.chipText, { color: on ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textBody }]}>{s.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {slot === 'jersey' && (
          <MarkingEditor closet={closet} balance={balance} onChange={setCloset} colors={colors} ink={ink} isDark={isDark} />
        )}

        <View style={styles.grid}>
          {items.map((item) => {
            const status = itemStatus(item, closet, balance, level.level);
            const label = statusLabel(item, status);
            const dim = status === 'locked' || status === 'short';
            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => onItem(item)}
                activeOpacity={0.75}
                style={[styles.item, {
                  width: cell,
                  backgroundColor: colors.bgCard,
                  borderColor: status === 'equipped' ? colors.accent : colors.borderColor,
                  borderWidth: status === 'equipped' ? 2 : 1,
                }]}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${label.text}`}
              >
                <View style={{ opacity: dim ? 0.4 : 1 }}>
                  <SvgIcon xml={icons[item.id]} size={cell - 36} />
                </View>
                <Text style={[styles.itemName, { color: colors.textBody }]} numberOfLines={1}>{item.name}</Text>
                <View style={styles.itemStatus}>
                  {label.icon ? <Ionicons name={label.icon} size={11} color={label.color} /> : null}
                  <Text style={[styles.itemStatusText, { color: label.color }]}>{label.text}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          가진 아이템을 누르면 입거나 벗어요. 포인트는 직관일지, 사진·소감, 새 구장, 업적으로 쌓여요.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  headerBtn: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  scroll: { padding: 16, paddingBottom: 40 },
  stage: { borderRadius: 20, borderWidth: 1, alignItems: 'center', paddingVertical: 14 },
  stageChip: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
  section: { fontSize: 15, fontWeight: '900', marginTop: 20, marginBottom: 10 },
  animalRow: { gap: 8, paddingRight: 8 },
  animal: { width: 86, borderRadius: 16, alignItems: 'center', paddingVertical: 10, gap: 2 },
  animalName: { fontSize: 13, fontWeight: '800', marginTop: 4 },
  animalPersona: { fontSize: 11, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 20, marginBottom: 12 },
  markCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  markBadge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markBadgeText: { fontSize: 22, fontWeight: '900' },
  markTitle: { fontSize: 15, fontWeight: '900' },
  markSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  markPrice: { fontSize: 14, fontWeight: '900' },
  markRow: { flexDirection: 'row', gap: 8 },
  markInput: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 15, fontWeight: '700' },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 10 },
  item: { borderRadius: 16, alignItems: 'center', paddingTop: 10, paddingBottom: 10, paddingHorizontal: 6 },
  itemName: { fontSize: 12.5, fontWeight: '700', marginTop: 4 },
  itemStatus: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  itemStatusText: { fontSize: 12, fontWeight: '800' },
  hint: { fontSize: 12, lineHeight: 18, marginTop: 16 },
});
