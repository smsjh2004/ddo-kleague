import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { SvgIcon } from '../components/CharacterAvatar';
import FlipCharacter, { BackPreview } from '../components/FlipCharacter';
import { PointChip } from '../components/CharacterCard';
import { showAlert } from '../utils/appAlert';
import { haptic } from '../utils/motion';
import {
  ANIMALS, SLOTS, MARKING, itemStatus, buyItem, setMarking, toggleEquip, lookFor, cleanMarking,
  registerMarking, isSavedMarking, isWornMarking, markingPrice, adsLeft, claimAd, AD_REWARD, AD_DAILY_LIMIT,
  ANIMAL_PRICE, animalStatus, buyAnimal, chooseAnimal,
} from '../utils/characterPoints';
import { showRewardedAd } from '../utils/ads';
import { showReward } from '../components/RewardSheet';
import { localToday } from '../hooks/useCharacter';
import {
  characterSvg, hasBackView, jerseyIconSvg, jerseyBackSvg, scarfIconSvg, hatIconSvg, backgroundIconSvg, cheerIconSvg, headbandIconSvg,
} from '../utils/characterArt';

const iconFor = (item, name) => {
  if (item.slot === 'jersey') return jerseyIconSvg(item.jersey, `ci_${item.id}`);
  if (item.slot === 'scarf') return scarfIconSvg(item.colors);
  if (item.slot === 'hat') return item.style === 'band' ? headbandIconSvg(item.colors, name) : hatIconSvg(item.colors);
  if (item.slot === 'cheer') return cheerIconSvg(item.cheer, item.colors, name);
  return backgroundIconSvg(item.bg);
};

// 마킹 tab: type a player's name and number and buy it with points. The form
// always starts empty: a bought marking cannot be edited, only worn again for
// free from the list below.
function MarkingEditor({ closet, look, balance, cell, onChange, onDraft, colors, ink, isDark }) {
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const clear = () => { setName(''); setNumber(''); onDraft?.(null); };

  const blurTimer = useRef(null);
  useEffect(() => () => { clearTimeout(blurTimer.current); onDraft?.(null); }, []);
  const typing = (n, num) => { clearTimeout(blurTimer.current); onDraft?.({ name: n, number: num }); };
  const stopTyping = () => {
    clearTimeout(blurTimer.current);
    blurTimer.current = setTimeout(() => onDraft?.(null), 200);
  };

  const draft = cleanMarking({ name, number });
  const blank = !draft.name && draft.number === '';
  const known = !blank && isSavedMarking(closet, draft);
  const worn = !blank && isWornMarking(closet, draft);
  const price = markingPrice(closet);
  const labelOf = (m) => [m.name, m.number].filter((x) => x !== '').join(' ');

  const confirm = () => {
    if (blank) return;
    if (known) {
      // Already bought: wear it from the list instead of buying it twice.
      haptic.light();
      onChange(setMarking(closet, draft));
      clear();
      return;
    }
    if (balance < price) {
      showAlert('포인트가 모자라요', `마킹 하나에 ${price.toLocaleString()}P가 필요해요. 직관일지를 쓰면 포인트가 쌓여요.`);
      return;
    }
    const doIt = () => {
      const r = registerMarking(closet, draft, balance);
      if (r.ok) { haptic.success(); onChange(r.closet); clear(); }
    };
    if (price === 0) { doIt(); return; }
    showAlert(`${labelOf(draft)} 마킹 구매`, `${price.toLocaleString()}P로 구매할까요? 구매한 마킹은 수정할 수 없어요. 내 마킹에 남아서 언제든 다시 입을 수 있어요.`, [
      { text: '취소', style: 'cancel' },
      { text: '구매', onPress: doIt },
    ]);
  };
  const wear = (m) => { haptic.light(); onChange(setMarking(closet, m)); };

  const action = blank ? '이름이나 번호를 입력해 주세요' : worn ? '이미 입고 있는 마킹이에요' : known ? '이미 산 마킹이에요 · 입기' : price === 0 ? '무료로 받기' : `${price.toLocaleString()}P로 구매`;
  const active = !blank && !worn;
  const box = [styles.markCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }];
  const input = [styles.markInput, { color: colors.textBody, borderColor: colors.borderColor, backgroundColor: isDark ? '#11151C' : '#F7F8FA' }];
  const saved = closet.savedMarkings || [];
  const off = !closet.marking?.name && closet.marking?.number === '';
  return (
    <View>
      <View style={box}>
        <View style={{ flex: 1, gap: 10 }}>
          <View style={styles.markHead}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.markTitle, { color: ink }]}>새 마킹 새기기</Text>
              <Text style={[styles.markSub, { color: colors.textMuted }]}>새 마킹은 하나에 {MARKING.price}P예요. 구매한 마킹은 수정할 수 없어요.</Text>
            </View>
            <BackPreview look={{ ...look, marking: draft }} size={84} />
          </View>
          <View style={styles.markRow}>
            <TextInput
              value={name}
              onChangeText={(t) => { setName(t); typing(t, number); }}
              onFocus={() => typing(name, number)}
              onBlur={stopTyping}
              maxLength={6}
              placeholder="선수 이름"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={[input, { flex: 1 }]}
              accessibilityLabel="마킹 이름, 6자까지"
            />
            <TextInput
              value={number}
              onChangeText={(t) => { const v = t.replace(/[^0-9]/g, ''); setNumber(v); typing(name, v); }}
              onFocus={() => typing(name, number)}
              onBlur={stopTyping}
              maxLength={2}
              keyboardType="number-pad"
              placeholder="번호"
              placeholderTextColor={colors.textMuted}
              returnKeyType="done"
              style={[input, { width: 64, textAlign: 'center' }]}
              accessibilityLabel="등번호, 0부터 99"
            />
          </View>
          <TouchableOpacity
            onPress={confirm}
            disabled={!active}
            style={[styles.markOk, { backgroundColor: active ? ink : colors.bgTag }]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !active }}
            accessibilityLabel={action}
          >
            <Text style={[styles.markOkText, { color: active ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textMuted }]}>{action}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={[styles.markListTitle, { color: ink }]}>내 마킹 {saved.length ? saved.length : ''}</Text>
      <View style={styles.grid}>
        <TouchableOpacity
          onPress={() => wear({ name: '', number: '' })}
          activeOpacity={0.75}
          style={[styles.item, { width: cell, backgroundColor: colors.bgCard, borderColor: off ? colors.accent : colors.borderColor, borderWidth: off ? 2 : 1 }]}
          accessibilityRole="button"
          accessibilityState={{ selected: off }}
          accessibilityLabel={`마킹 없이 입기${off ? ', 착용 중' : ''}`}
        >
          <View style={{ width: cell - 36, height: cell - 36, alignItems: 'center', justifyContent: 'center' }}>
            <SvgIcon xml={jerseyBackSvg(look.jersey, null, 'mk_none')} size={cell - 44} />
          </View>
          <Text style={[styles.itemName, { color: colors.textBody }]}>마킹 없음</Text>
          <Text style={[styles.itemStatusText, { color: off ? colors.accent : colors.textMuted }]}>{off ? '착용 중' : '무료'}</Text>
        </TouchableOpacity>
        {saved.map((m, i) => {
          const on = isWornMarking(closet, m);
          const label = labelOf(m);
          return (
            <TouchableOpacity
              key={label}
              onPress={() => wear(m)}
              activeOpacity={0.75}
              style={[styles.item, { width: cell, backgroundColor: colors.bgCard, borderColor: on ? colors.accent : colors.borderColor, borderWidth: on ? 2 : 1 }]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`내 마킹 ${label}${on ? ', 착용 중' : ''}`}
              accessibilityHint="누르면 이 마킹으로 바꿔 입어요"
            >
              <View style={{ width: cell - 36, height: cell - 36, alignItems: 'center', justifyContent: 'center' }}>
                <SvgIcon xml={jerseyBackSvg(look.jersey, m, `mk_${i}`)} size={cell - 44} />
              </View>
              <Text style={[styles.itemName, { color: colors.textBody }]} numberOfLines={1}>{label}</Text>
              <Text style={[styles.itemStatusText, { color: on ? colors.accent : colors.textMuted }]}>{on ? '착용 중' : '보유'}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        구매한 마킹은 사라지지 않아요. 눌러서 언제든 바꿔 입을 수 있어요.
      </Text>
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
  const [adBusy, setAdBusy] = useState(false);
  // The marking being typed (null when not typing): the stage turns around
  // and shows it on the shirt back.
  const [markDraft, setMarkDraft] = useState(null);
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

  // Animals: the tiger and the fan's club animal are free, the rest cost
  // ANIMAL_PRICE once. A locked one is shown faded with its price.
  const onAnimal = (a) => {
    const status = animalStatus(closet, a.key, balance, myTeam);
    if (status === 'free' || status === 'owned') {
      haptic.light();
      setCloset(chooseAnimal(closet, a.key, myTeam));
      return;
    }
    if (status === 'short') {
      showAlert('포인트가 모자라요', `${a.name} 캐릭터는 ${ANIMAL_PRICE.toLocaleString()}P가 필요해요. 직관일지를 쓰거나 광고를 보면 포인트가 쌓여요.`);
      return;
    }
    showAlert(`${a.name} · ${a.persona}`, `${ANIMAL_PRICE.toLocaleString()}P로 데려올까요? 한 번 데려오면 언제든 바꿔 쓸 수 있어요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '데려오기',
        onPress: () => {
          const r = buyAnimal(closet, a.key, balance, myTeam);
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
          <FlipCharacter
            look={markDraft ? { ...look, marking: cleanMarking(markDraft) } : look}
            mood={mood.mood}
            rain={mood.rain}
            size={170}
            showBack={!!markDraft}
            onTurn={() => haptic.light()}
          />
          {hasBackView(look.animal) && (
            <Text style={[styles.turnHint, { color: colors.textMuted }]}>눌러서 등번호 보기</Text>
          )}
        </View>

        {(() => {
          const left = adsLeft(closet, localToday());
          const watch = async () => {
            if (left <= 0 || adBusy) return;
            setAdBusy(true);
            try {
              const earned = await showRewardedAd();
              if (!earned) {
                showAlert('포인트를 받지 못했어요', '광고를 끝까지 보지 않았거나 광고를 불러오지 못했어요. 잠시 후 다시 해 주세요.');
                return;
              }
              const r = claimAd(character.closetRef?.current || closet, localToday());
              if (!r.ok) return;
              setCloset(r.closet);
              haptic.success();
              showReward({ gain: { rows: [{ key: 'ad', label: '광고 보고 받기', count: 1, amount: r.amount }], total: r.amount }, look, mood: 'win', title: '포인트를 받았어요!', subtitle: `오늘 ${AD_DAILY_LIMIT - left + 1}/${AD_DAILY_LIMIT}번째` });
            } finally {
              setAdBusy(false);
            }
          };
          return (
            <View style={[styles.adCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
              <Ionicons name="play-circle" size={30} color={ink} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.adTitle, { color: ink }]}>광고 보고 {AD_REWARD.min}~{AD_REWARD.max}P 받기</Text>
                <Text style={[styles.adSub, { color: colors.textMuted }]}>{left > 0 ? `오늘 ${left}번 더 받을 수 있어요` : '오늘은 다 받았어요. 내일 또 만나요!'}</Text>
              </View>
              <TouchableOpacity
                onPress={watch}
                disabled={left <= 0 || adBusy}
                style={[styles.adBtn, { backgroundColor: left > 0 ? ink : colors.bgTag, opacity: adBusy ? 0.6 : 1 }]}
                accessibilityRole="button"
                accessibilityLabel={`광고 보고 ${AD_REWARD.min}에서 ${AD_REWARD.max}포인트 받기, 오늘 ${left}번 남음`}
              >
                <Text style={[styles.adBtnText, { color: left > 0 ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textMuted }]}>{adBusy ? '불러오는 중' : '보기'}</Text>
              </TouchableOpacity>
            </View>
          );
        })()}

        <Text style={[styles.section, { color: ink }]}>캐릭터</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.animalRow}>
          {ANIMALS.map((a) => {
            const on = a.key === currentAnimal;
            const status = animalStatus(closet, a.key, balance, myTeam);
            const locked = status === 'buyable' || status === 'short';
            const tag = on ? '사용 중' : status === 'free' ? '기본' : status === 'owned' ? '보유' : `${ANIMAL_PRICE.toLocaleString()}P`;
            return (
              <TouchableOpacity
                key={a.key}
                onPress={() => onAnimal(a)}
                style={[styles.animal, { backgroundColor: colors.bgCard, borderColor: on ? ink : colors.borderColor, borderWidth: on ? 2 : 1 }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${a.name}, ${a.persona}, ${locked ? `잠김, ${ANIMAL_PRICE}포인트` : tag}`}
              >
                <View style={{ opacity: locked ? 0.35 : 1 }}>
                  <SvgIcon xml={animalIcons[a.key]} size={58} />
                </View>
                {locked && (
                  <View style={[styles.animalLock, { backgroundColor: ink }]}>
                    <Ionicons name="lock-closed" size={12} color={isDark ? '#0B1F45' : '#FFFFFF'} />
                  </View>
                )}
                <Text style={[styles.animalName, { color: locked ? colors.textMuted : ink }]}>{a.name}</Text>
                <Text style={[styles.animalPersona, { color: colors.textMuted }]}>{a.persona}</Text>
                <Text style={[styles.animalTag, { color: on ? colors.accent : locked && status === 'buyable' ? ink : colors.textMuted }]}>{tag}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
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
        </ScrollView>

        {slot === 'marking' ? (
          <MarkingEditor closet={closet} look={look} balance={balance} cell={cell} onChange={setCloset} onDraft={setMarkDraft} colors={colors} ink={ink} isDark={isDark} />
        ) : (
        <>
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
        </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  headerBtn: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  scroll: { padding: 16, paddingBottom: 40 },
  turnHint: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  markHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stage: { borderRadius: 20, borderWidth: 1, alignItems: 'center', paddingVertical: 14 },
  stageChip: { position: 'absolute', top: 12, right: 12, zIndex: 1 },
  section: { fontSize: 15, fontWeight: '900', marginTop: 20, marginBottom: 10 },
  animalRow: { gap: 8, paddingRight: 8 },
  animal: { width: 86, borderRadius: 16, alignItems: 'center', paddingVertical: 10, gap: 2 },
  animalName: { fontSize: 13, fontWeight: '800', marginTop: 4 },
  animalPersona: { fontSize: 11, fontWeight: '600' },
  animalTag: { fontSize: 11, fontWeight: '800', marginTop: 2 },
  animalLock: { position: 'absolute', top: 8, right: 8, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chipsScroll: { marginTop: 20, marginBottom: 12, marginHorizontal: -16, flexGrow: 0 },
  chips: { flexDirection: 'row', gap: 6, paddingHorizontal: 16 },
  markListTitle: { fontSize: 15, fontWeight: '900', marginTop: 18, marginBottom: 10 },
  markCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 10 },
  markBadge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  markBadgeText: { fontSize: 22, fontWeight: '900' },
  markTitle: { fontSize: 15, fontWeight: '900' },
  markSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  markPrice: { fontSize: 14, fontWeight: '900' },
  markRow: { flexDirection: 'row', gap: 8 },
  markOk: { height: 46, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  markOkText: { fontSize: 15, fontWeight: '900' },
  savedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  savedChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  savedText: { fontSize: 13, fontWeight: '800' },
  adCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14, marginTop: 10 },
  adTitle: { fontSize: 15, fontWeight: '900' },
  adSub: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  adBtn: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  adBtnText: { fontSize: 14, fontWeight: '900' },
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
