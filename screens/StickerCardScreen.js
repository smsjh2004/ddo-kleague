import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity, ScrollView, Image, StyleSheet,
  Animated, PanResponder, useWindowDimensions, StatusBar, ActivityIndicator,
  NativeModules, TurboModuleRegistry,
} from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { storage } from '../utils/storage';
import { showAlert } from '../utils/appAlert';
import { haptic } from '../utils/motion';
import { calculateOutcome } from '../utils/achievements';
import { characterSvg } from '../utils/characterArt';
import { DECOR, tapeSvg, ticketSvg, dateStampSvg, memoSvg, MEMO_COLORS } from '../utils/stickerArt';
import {
  FRAMES, CARD_RATIO, MAX_STICKERS, normalizeCard, addItem, moveItem, transformItem,
  raiseItem, removeItem, updateItem, nextMood,
} from '../utils/stickerCard';
import { teamColors } from '../hooks/useCharacter';

const keyFor = (logId) => `kleague_deco:${logId}`;
const DECOR_BY_KEY = Object.fromEntries(DECOR.map((d) => [d.key, d]));
const moodOf = (log, myTeam) => {
  const o = calculateOutcome(log, myTeam);
  return o === '승' ? 'win' : o === '패' ? 'lose' : o === '무' ? 'draw' : 'idle';
};

// Native modules for export. Checked before they are required, so an older
// app build without them still opens the editor and explains instead of
// throwing.
function nativeModule(name) {
  try {
    if (name === 'shot') {
      if (!TurboModuleRegistry.get('RNViewShot') && !NativeModules.RNViewShot) return null;
      return require('react-native-view-shot');
    }
    if (name === 'library') {
      if (!requireOptionalNativeModule('ExpoMediaLibrary')) return null;
      return require('expo-media-library/legacy');
    }
    if (name === 'sharing') {
      if (!requireOptionalNativeModule('ExpoSharing')) return null;
      return require('expo-sharing');
    }
  } catch {
    return null;
  }
  return null;
}

function gridPaper(w, h, tint) {
  let lines = '';
  for (let x = 16; x < w; x += 16) lines += `<path d="M${x} 0 L${x} ${h}" stroke="${tint}" stroke-width="1"/>`;
  for (let y = 16; y < h; y += 16) lines += `<path d="M0 ${y} L${w} ${y}" stroke="${tint}" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#FFFDF7"/>${lines}</svg>`;
}

// One sticker: drag with one finger, pinch and twist with two.
function Sticker({ item, xml, cardW, cardH, base, selected, showFrame, onSelect, onMove, onTransform }) {
  const pan = useRef(new Animated.ValueXY()).current;
  const scaleBy = useRef(new Animated.Value(1)).current;
  const rotBy = useRef(new Animated.Value(0)).current;
  const pinch = useRef(null);
  const live = useRef({ s: 1, r: 0 });
  const handlers = useRef({});
  handlers.current = { onSelect, onMove, onTransform, cardW, cardH };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      handlers.current.onSelect(item.id);
      pinch.current = null;
      live.current = { s: 1, r: 0 };
    },
    onPanResponderMove: (e, g) => {
      const t = e.nativeEvent.touches;
      if (t.length >= 2) {
        const dx = t[1].pageX - t[0].pageX, dy = t[1].pageY - t[0].pageY;
        const dist = Math.hypot(dx, dy), ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (!pinch.current) pinch.current = { dist, ang };
        live.current = { s: dist / pinch.current.dist, r: ang - pinch.current.ang };
        scaleBy.setValue(live.current.s);
        rotBy.setValue(live.current.r);
      } else if (!pinch.current) {
        pan.setValue({ x: g.dx, y: g.dy });
      }
    },
    onPanResponderRelease: (e, g) => {
      const h = handlers.current;
      if (pinch.current) h.onTransform(item.id, live.current.s, live.current.r);
      else if (Math.abs(g.dx) + Math.abs(g.dy) > 2) h.onMove(item.id, g.dx / h.cardW, g.dy / h.cardH);
      pan.setValue({ x: 0, y: 0 });
      scaleBy.setValue(1);
      rotBy.setValue(0);
      pinch.current = null;
    },
  }), [item.id]);

  const size = base * item.scale;
  const rotate = Animated.add(rotBy, item.rot).interpolate({ inputRange: [-7200, 7200], outputRange: ['-7200deg', '7200deg'] });
  return (
    <Animated.View
      {...responder.panHandlers}
      style={{
        position: 'absolute',
        left: item.x * cardW - size / 2,
        top: item.y * cardH - size / 2,
        width: size,
        height: size,
        zIndex: item.z,
        transform: [{ translateX: pan.x }, { translateY: pan.y }, { rotate }, { scale: scaleBy }],
      }}
    >
      <SvgXml xml={xml} width="100%" height="100%" />
      {selected && showFrame ? <View pointerEvents="none" style={styles.selFrame} /> : null}
    </Animated.View>
  );
}

export default function StickerCardScreen({ visible, log, look, myTeam, theme = 'light', onClose }) {
  const colors = Colors[theme];
  const isDark = theme === 'dark';
  const ink = isDark ? '#F2F4F7' : colors.brandNavy;
  const { width } = useWindowDimensions();
  const cardW = Math.min(width - 40, 380);
  const cardH = Math.round(cardW * CARD_RATIO);
  const base = cardW * 0.3;
  const club = teamColors(myTeam) || ['#1E4E9C', '#F6C343'];
  const defaultMood = log ? moodOf(log, myTeam) : 'idle';

  const [card, setCard] = useState(null);
  const [selected, setSelected] = useState(null);
  const [capturing, setCapturing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [memoOpen, setMemoOpen] = useState(false);
  const [memoText, setMemoText] = useState('');
  const [memoColor, setMemoColor] = useState(0);
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!visible || !log) return undefined;
    let cancelled = false;
    setSelected(null);
    setMemoOpen(false);
    storage.getItem(keyFor(log.id), null).then((saved) => {
      if (!cancelled) setCard(normalizeCard(saved, log, defaultMood));
    });
    return () => { cancelled = true; };
  }, [visible, log?.id]);

  // Kept on this phone only, so the card can be edited again later.
  const commit = (next) => {
    setCard(next);
    if (log) storage.setItem(keyFor(log.id), next).catch(() => {});
  };

  const svgFor = (item) => {
    switch (item.type) {
      case 'character': return characterSvg({ ...look, mood: item.mood || defaultMood, idPrefix: `st${item.id}` });
      case 'ticket': return ticketSvg(log, club);
      case 'date': return dateStampSvg(log.date, club[0]);
      case 'tape': return tapeSvg(club);
      case 'memo': return memoSvg(item.text, MEMO_COLORS[item.color] || MEMO_COLORS[0]);
      default: return DECOR_BY_KEY[item.type]?.svg() || DECOR[0].svg();
    }
  };

  const tray = useMemo(() => {
    if (!log) return [];
    return [
      { type: 'character', label: '내 캐릭터', xml: characterSvg({ ...look, mood: defaultMood, idPrefix: 'tray' }) },
      { type: 'ticket', label: '티켓', xml: ticketSvg(log, club) },
      { type: 'date', label: '날짜 도장', xml: dateStampSvg(log.date, club[0]) },
      { type: 'tape', label: '마스킹 테이프', xml: tapeSvg(club) },
      ...DECOR.map((d) => ({ type: d.key, label: d.label, xml: d.svg() })),
    ];
  }, [log?.id, look, myTeam]);

  if (!visible || !log) return null;

  const photos = Array.isArray(log.photos) ? log.photos : [];
  const sel = card?.items.find((it) => it.id === selected);

  const add = (type, extra = {}) => {
    if (!card) return;
    if (card.items.length >= MAX_STICKERS) {
      showAlert('스티커가 가득 찼어요', `한 장에 ${MAX_STICKERS}개까지 붙일 수 있어요.`);
      return;
    }
    haptic.light();
    const next = addItem(card, { type, ...(type === 'character' ? { mood: defaultMood } : {}), ...extra });
    commit(next);
    setSelected(next.items[next.items.length - 1].id);
  };

  const addMemo = () => {
    const t = memoText.trim();
    if (!t) return;
    add('memo', { text: t.slice(0, 20), color: memoColor, scale: 1.3 });
    setMemoText('');
    setMemoOpen(false);
  };

  const capture = async () => {
    const shot = nativeModule('shot');
    if (!shot?.captureRef) throw new Error('NO_NATIVE');
    setSelected(null);
    setCapturing(true);
    await new Promise((r) => setTimeout(r, 80));
    try {
      return await shot.captureRef(canvasRef, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1350 });
    } finally {
      setCapturing(false);
    }
  };

  const needUpdate = () => showAlert('앱 업데이트가 필요해요', '카드를 저장하고 공유하려면 최신 버전으로 업데이트해 주세요.');

  const share = async (uri) => {
    const sharing = nativeModule('sharing');
    if (!sharing?.shareAsync) return needUpdate();
    const file = uri || await capture();
    await sharing.shareAsync(file, { mimeType: 'image/png', dialogTitle: '다꾸 카드 공유', UTI: 'public.png' });
  };

  const run = async (fn) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      if (__DEV__) console.warn('[deco] export failed', e?.code, e?.message);
      if (e?.message === 'NO_NATIVE') needUpdate();
      else showAlert('저장하지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const saveToPhotos = () => run(async () => {
    const lib = nativeModule('library');
    if (!lib?.saveToLibraryAsync) return needUpdate();
    const uri = await capture();
    const perm = await lib.requestPermissionsAsync(true);
    if (!perm?.granted) {
      showAlert('사진첩 권한이 없어요', '공유하기로 저장할 수 있어요.', [
        { text: '닫기', style: 'cancel' },
        { text: '공유하기', onPress: () => run(() => share(uri)) },
      ]);
      return;
    }
    await lib.saveToLibraryAsync(uri);
    haptic.success();
    showAlert('저장했어요', '사진첩에서 다꾸 카드를 볼 수 있어요.');
  });

  const reset = () => showAlert('처음부터 다시 꾸밀까요?', '붙인 스티커가 모두 사라져요.', [
    { text: '취소', style: 'cancel' },
    { text: '다시 꾸미기', style: 'destructive', onPress: () => { setSelected(null); commit(normalizeCard(null, log, defaultMood)); } },
  ]);

  const frame = card?.frame || 'polaroid';
  const photoUri = card && card.photo >= 0 ? photos[card.photo] : null;
  const pad = frame === 'polaroid' ? 14 : 0;
  const photoBox = frame === 'polaroid'
    ? { left: pad, top: pad, width: cardW - pad * 2, height: cardW - pad * 2 }
    : { left: 0, top: 0, width: cardW, height: cardH };

  const tool = (icon, label, onPress) => (
    <TouchableOpacity onPress={onPress} style={styles.tool} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color={ink} />
      <Text style={[styles.toolText, { color: colors.textMuted }]}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bgBody }}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="닫기">
            <Ionicons name="close" size={24} color={colors.textBody} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: ink }]}>다꾸 카드</Text>
          <TouchableOpacity onPress={reset} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="처음부터 다시 꾸미기">
            <Ionicons name="refresh" size={21} color={colors.textBody} />
          </TouchableOpacity>
        </View>

        <View style={styles.canvasWrap}>
          <View
            ref={canvasRef}
            collapsable={false}
            style={[styles.canvas, {
              width: cardW,
              height: cardH,
              backgroundColor: frame === 'photocard' ? club[0] : '#FFFFFF',
              borderRadius: frame === 'photocard' ? 20 : 4,
            }]}
          >
            {frame === 'grid' || !photoUri ? (
              <View style={[styles.abs, frame === 'grid' ? { left: 0, top: 0, width: cardW, height: cardH } : photoBox]}>
                <SvgXml xml={gridPaper(Math.round(frame === 'grid' ? cardW : photoBox.width), Math.round(frame === 'grid' ? cardH : photoBox.height), '#E3E8F0')} width="100%" height="100%" />
              </View>
            ) : null}
            {photoUri && frame !== 'grid' ? (
              <Image source={{ uri: photoUri }} style={[styles.abs, photoBox, frame === 'photocard' && { borderRadius: 20 }]} resizeMode="cover" />
            ) : null}
            {frame === 'photocard' ? <View pointerEvents="none" style={[styles.abs, styles.cardBorder, { width: cardW, height: cardH, borderColor: club[0] }]} /> : null}
            <TouchableOpacity activeOpacity={1} style={[styles.abs, { left: 0, top: 0, width: cardW, height: cardH }]} onPress={() => setSelected(null)} accessible={false} />
            {card ? card.items.map((item) => (
              <Sticker
                key={item.id}
                item={item}
                xml={svgFor(item)}
                cardW={cardW}
                cardH={cardH}
                base={base}
                selected={item.id === selected}
                showFrame={!capturing}
                onSelect={setSelected}
                onMove={(id, dx, dy) => commit(moveItem(card, id, dx, dy))}
                onTransform={(id, s, r) => commit(transformItem(card, id, s, r))}
              />
            )) : null}
          </View>
        </View>
        {memoOpen ? (
          <View style={[styles.memoBox, styles.memoFloat, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <TextInput
              value={memoText}
              onChangeText={setMemoText}
              maxLength={20}
              placeholder="한 줄 메모 (20자)"
              placeholderTextColor={colors.textMuted}
              style={[styles.memoInput, { color: colors.textBody, borderColor: colors.borderColor }]}
              returnKeyType="done"
              onSubmitEditing={addMemo}
              autoFocus
            />
            <View style={styles.memoColors}>
              {MEMO_COLORS.map((c, i) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setMemoColor(i)}
                  style={[styles.memoColor, { backgroundColor: c, borderColor: memoColor === i ? ink : colors.borderColor, borderWidth: memoColor === i ? 3 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel={`메모 색 ${i + 1}`}
                />
              ))}
              <TouchableOpacity onPress={addMemo} style={[styles.memoAdd, { backgroundColor: ink }]} accessibilityRole="button">
                <Text style={{ color: isDark ? '#0B1F45' : '#FFFFFF', fontWeight: '900' }}>붙이기</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.panel} keyboardShouldPersistTaps="handled">
          {sel ? (
            <View style={[styles.toolbar, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
              {tool('remove', '작게', () => commit(transformItem(card, sel.id, 1 / 1.15, 0)))}
              {tool('add', '크게', () => commit(transformItem(card, sel.id, 1.15, 0)))}
              {tool('refresh', '돌리기', () => commit(transformItem(card, sel.id, 1, 15)))}
              {sel.type === 'character' ? tool('happy-outline', '표정', () => commit(updateItem(card, sel.id, { mood: nextMood(sel.mood || defaultMood) }))) : null}
              {tool('layers-outline', '맨 앞', () => commit(raiseItem(card, sel.id)))}
              {tool('trash-outline', '삭제', () => { commit(removeItem(card, sel.id)); setSelected(null); })}
            </View>
          ) : (
            <Text style={[styles.hint, { color: colors.textMuted }]}>스티커를 눌러 붙이고, 끌어서 옮겨요. 두 손가락으로 키우고 돌릴 수 있어요.</Text>
          )}

          <View style={styles.chips}>
            {FRAMES.map((f) => {
              const on = f.key === frame;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => commit({ ...card, frame: f.key })}
                  style={[styles.chip, { backgroundColor: on ? ink : colors.bgCard, borderColor: on ? ink : colors.borderColor }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.chipText, { color: on ? (isDark ? '#0B1F45' : '#FFFFFF') : colors.textBody }]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {photos.length > 0 && frame !== 'grid' ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
              <TouchableOpacity
                onPress={() => commit({ ...card, photo: -1 })}
                style={[styles.photoThumb, styles.noPhoto, { borderColor: card?.photo === -1 ? ink : colors.borderColor, backgroundColor: colors.bgCard }]}
                accessibilityRole="button"
                accessibilityLabel="사진 없이"
              >
                <Ionicons name="grid-outline" size={20} color={colors.textMuted} />
              </TouchableOpacity>
              {photos.map((uri, i) => (
                <TouchableOpacity key={i} onPress={() => commit({ ...card, photo: i })} accessibilityRole="button" accessibilityLabel={`사진 ${i + 1}`}>
                  <Image source={{ uri }} style={[styles.photoThumb, { borderColor: card?.photo === i ? ink : 'transparent' }]} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}

          <View style={styles.trayHead}>
            <Text style={[styles.section, { color: ink }]}>스티커</Text>
            <TouchableOpacity onPress={() => setMemoOpen(!memoOpen)} style={[styles.memoBtn, { borderColor: colors.borderColor, backgroundColor: colors.bgCard }]} accessibilityRole="button">
              <Ionicons name="text" size={15} color={ink} />
              <Text style={[styles.memoBtnText, { color: ink }]}>글씨 붙이기</Text>
            </TouchableOpacity>
          </View>


          <View style={styles.tray}>
            {tray.map((t) => (
              <TouchableOpacity
                key={t.type}
                onPress={() => add(t.type)}
                style={[styles.trayItem, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}
                accessibilityRole="button"
                accessibilityLabel={`${t.label} 스티커 붙이기`}
              >
                <SvgXml xml={t.xml} width={46} height={46} />
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.borderColor, backgroundColor: colors.bgBody }]}>
          <TouchableOpacity onPress={() => run(() => share())} style={[styles.footBtn, styles.footGhost, { borderColor: ink }]} accessibilityRole="button" disabled={busy}>
            <Ionicons name="share-social-outline" size={18} color={ink} />
            <Text style={[styles.footText, { color: ink }]}>공유</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={saveToPhotos} style={[styles.footBtn, { backgroundColor: ink, flex: 1.6 }]} accessibilityRole="button" disabled={busy}>
            {busy ? <ActivityIndicator color={isDark ? '#0B1F45' : '#FFFFFF'} /> : <Ionicons name="download-outline" size={18} color={isDark ? '#0B1F45' : '#FFFFFF'} />}
            <Text style={[styles.footText, { color: isDark ? '#0B1F45' : '#FFFFFF' }]}>사진첩에 저장</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  headerBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '900' },
  canvasWrap: { alignItems: 'center', paddingVertical: 6 },
  canvas: { overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  abs: { position: 'absolute' },
  cardBorder: { left: 0, top: 0, borderWidth: 8, borderRadius: 20 },
  selFrame: { position: 'absolute', left: -4, top: -4, right: -4, bottom: -4, borderWidth: 2, borderStyle: 'dashed', borderColor: '#2E7DFF', borderRadius: 8 },
  panel: { paddingHorizontal: 16, paddingBottom: 16 },
  hint: { fontSize: 12.5, lineHeight: 18, marginTop: 6, marginBottom: 2, textAlign: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-around', borderWidth: 1, borderRadius: 14, paddingVertical: 6, marginTop: 4 },
  tool: { alignItems: 'center', minWidth: 44, paddingVertical: 2 },
  toolText: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 12 },
  chip: { height: 34, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '800' },
  photoRow: { gap: 8, marginTop: 10 },
  photoThumb: { width: 52, height: 52, borderRadius: 10, borderWidth: 2 },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  trayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 8 },
  section: { fontSize: 15, fontWeight: '900' },
  memoBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  memoBtnText: { fontSize: 12.5, fontWeight: '800' },
  memoBox: { borderWidth: 1, borderRadius: 14, padding: 10, marginBottom: 10, gap: 8 },
  memoFloat: { position: 'absolute', top: 64, left: 16, right: 16, zIndex: 20, elevation: 8, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  memoInput: { height: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, fontSize: 15 },
  memoColors: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memoColor: { width: 26, height: 26, borderRadius: 13 },
  memoAdd: { marginLeft: 'auto', height: 34, paddingHorizontal: 14, borderRadius: 10, justifyContent: 'center' },
  tray: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trayItem: { width: 60, height: 60, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1 },
  footBtn: { flex: 1, height: 50, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footGhost: { borderWidth: 1.5 },
  footText: { fontSize: 15, fontWeight: '900' },
});
