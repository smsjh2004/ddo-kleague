import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  PanResponder,
  Keyboard,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  Dimensions,
  Image,
  Animated,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import BottomInset from '../components/BottomInset';
import { LEAGUE_TEAMS, TEAM_STADIUMS } from '../constants/TeamData';
import { Colors } from '../constants/Colors';
import { webContentWidth } from '../constants/sharedStyles';
import TeamBadge from '../components/TeamBadge';
import { getRefereeStatus } from '../utils/refereeStatus';
import { getTodayString, buildMonthGrid } from '../utils/date';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import useBack from '../hooks/useBack';
import { showAlert } from '../utils/appAlert';
import GoodsModal from './GoodsModal';
import { Ionicons } from '@expo/vector-icons';
import PressableScale from '../components/ui/PressableScale';
import { Accent } from '../constants/theme';
import { restyle } from '../utils/restyle';
import { recentUnloggedMatches, matchesOn, findLogForMatch, toAutofill } from '../utils/recentMatches';

const { width } = Dimensions.get('window');

// Stored weather values keep their emoji prefix for older records; the UI shows an icon.
const WEATHER_ICONS = { '☀️맑음': 'sunny-outline', '☁️흐림': 'cloud-outline', '🌧️비': 'rainy-outline', '❄️눈': 'snow-outline' };

export default function DiaryWriteScreen({
  theme = 'light',
  onSave,
  onCancel,
  autofillData,
  clearAutofill,
  editLogData,
  existingExpenses,
  goods = [],
  existingGoodsIds = [],
  onSaveGoods,
  isPremium = false,
  friends = [],
  schedule = [],
  logs = [],
  myTeam = '',
  onViewLog,
}) {
  const [step, setStep] = useState(1);
  const [newGoodsModalVisible, setNewGoodsModalVisible] = useState(false);
  
  // Form State
  // A game starts at 0:0; the fan only types the goals.
  const [homeScore, setHomeScore] = useState('0');
  const [awayScore, setAwayScore] = useState('0');
  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [date, setDate] = useState(getTodayString());
  const [stadium, setStadium] = useState('');

  // A new diary starts by picking a recent game the fan has not written up;
  // edits and games handed over from the schedule go straight to the form.
  const recentGames = useMemo(
    () => (editLogData || autofillData ? [] : recentUnloggedMatches(schedule, logs, myTeam, getTodayString())),
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const [entryMode, setEntryMode] = useState(recentGames.length > 0 ? 'pick' : 'form');
  // A game handed over from the schedule is already chosen, so the form skips
  // the "which game" header and the same-day game chips.
  const [fromSchedule] = useState(Boolean(autofillData));
  const dayGames = useMemo(() => (editLogData ? [] : matchesOn(schedule, date)), [schedule, date, editLogData]);
  const existingLog = !editLogData && homeTeam && awayTeam
    ? findLogForMatch(logs, { date, home: homeTeam, away: awayTeam })
    : null;

  const applyMatch = (match) => {
    const a = toAutofill(match);
    setDate(a.date);
    setStadium(a.stadium);
    setHomeTeam(a.homeTeam);
    setAwayTeam(a.awayTeam);
    setHomeScore(a.homeScore === null ? '0' : String(a.homeScore));
    setAwayScore(a.awayScore === null ? '0' : String(a.awayScore));
    setEntryMode('form');
  };
  // The chosen game first, then the fan's own team's, then the rest.
  const dayRank = (m) => (m.home === homeTeam && m.away === awayTeam ? 2 : m.home === myTeam.trim() || m.away === myTeam.trim() ? 1 : 0);
  const shortDay = (day) => {
    const d = new Date(day);
    return Number.isNaN(d.getTime()) ? day : `${day.slice(5).replace('-', '.')} ${['일', '월', '화', '수', '목', '금', '토'][d.getDay()]}`;
  };
  const [rating, setRating] = useState(0);
  const [photos, setPhotos] = useState([]);
  const [review, setReview] = useState('');
  const [companionChip, setCompanionChip] = useState('혼관'); // 혼관/친구/가족/연인/기타
  const [customCompanionText, setCustomCompanionText] = useState('');
  // Each slot is either a friend picked from the selector or a manually-typed
  // name - { id, mode: 'friend'|'custom', friendId, customText }.
  const [companionSlots, setCompanionSlots] = useState([]);
  // Two ways in: pick a friend from the app (the list opens under the buttons),
  // or type a name. A typed row is focused right away.
  const [friendListOpen, setFriendListOpen] = useState(false);
  const [focusSlotId, setFocusSlotId] = useState(null);
  const newSlotId = () => 'slot-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const addCompanionSlot = () => {
    const id = newSlotId();
    setCompanionSlots((prev) => [...prev, { id, mode: 'custom', friendId: null, customText: '' }]);
    setFocusSlotId(id);
    setFriendListOpen(false);
  };
  const addFriendSlot = (friendId) => {
    setCompanionSlots((prev) => [...prev, { id: newSlotId(), mode: 'friend', friendId, customText: '' }]);
    setFriendListOpen(false);
  };
  const updateCompanionSlot = (id, patch) => {
    setCompanionSlots((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };
  const removeCompanionSlot = (id) => {
    setCompanionSlots((prev) => prev.filter((s) => s.id !== id));
  };
  const [weather, setWeather] = useState('☀️맑음');
  const [selectedGoodsIds, setSelectedGoodsIds] = useState([]);
  const [goodsPickerVisible, setGoodsPickerVisible] = useState(false);
  const [refereeScore, setRefereeScore] = useState(50);
  const sliderWidthRef = useRef(250);
  const scoreAt = (x) => Math.round(Math.max(0, Math.min(1, (x - 12) / sliderWidthRef.current)) * 100);
  // Where the finger went down, and whether this touch became a horizontal drag.
  // Later positions come from the gesture distance, not from locationX.
  const sliderTouchRef = useRef({ x: 0, dragging: false });
  const sliderResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      sliderTouchRef.current = { x: e.nativeEvent.locationX, dragging: false };
    },
    // Give a vertical swipe back to the ScrollView, but keep a drag already under way.
    onPanResponderTerminationRequest: (_, g) => !sliderTouchRef.current.dragging && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => {
      const touch = sliderTouchRef.current;
      if (!touch.dragging && Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy)) touch.dragging = true;
      if (touch.dragging) setRefereeScore(scoreAt(touch.x + g.dx));
    },
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) < 6 && Math.abs(g.dy) < 6) setRefereeScore(scoreAt(sliderTouchRef.current.x));
    },
  })).current;
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [pickerCalendarDate, setPickerCalendarDate] = useState(new Date());

  const openDatePicker = () => {
    let initialDate = new Date();
    if (date.trim()) {
      const parsed = new Date(date.trim());
      if (!isNaN(parsed.getTime())) {
        initialDate = parsed;
      }
    }
    setPickerCalendarDate(initialDate);
    setDatePickerVisible(true);
  };

  const renderPickerCalendarCells = () => {
    const year = pickerCalendarDate.getFullYear();
    const month = pickerCalendarDate.getMonth();
    const { firstDayIndex, lastDate, prevLastDate, monthStr } = buildMonthGrid(year, month);

    const cells = [];

    // 1. Prev month trailing cells
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevLastDate - i;
      cells.push(
        <View key={`prev-${dayNum}`} style={{ width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: activeColors.textMuted, opacity: 0.3, fontSize: 12 }}>{dayNum}</Text>
        </View>
      );
    }

    // 2. Current month cells
    for (let i = 1; i <= lastDate; i++) {
      const dayStr = `${monthStr}-${i.toString().padStart(2, '0')}`;
      const isSelected = date === dayStr;
      
      cells.push(
        <TouchableOpacity
          key={`curr-${i}`}
          style={{
            width: '14.28%',
            aspectRatio: 1,
            justifyContent: 'center',
            alignItems: 'center',
          }}
          onPress={() => {
            setDate(dayStr);
            setDatePickerVisible(false);
          }}
        >
          {/* Fixed-size circle so the highlight stays round on any screen
              width - a radius on the percentage-width cell itself only looks
              circular on narrow viewports. */}
          <View style={[styles.pickerDayCircle, isSelected && { backgroundColor: activeColors.brandRed }]}>
            <Text style={{
              fontSize: 12,
              fontWeight: '700',
              color: isSelected ? '#ffffff' : activeColors.textBody,
            }}>{i}</Text>
          </View>
        </TouchableOpacity>
      );
    }

    return cells;
  };

  // Step 3 (지출일지 기록) Integrated Expenses State - a flat list of entries
  // (not one-slot-per-category) so a category can hold multiple expenses.
  const [expenseTrackingEnabled, setExpenseTrackingEnabled] = useState(false);
  const [expenseEntries, setExpenseEntries] = useState([]); // { id, category, amount, memo }[]

  const EXPENSE_DEFAULT_MEMO = {
    ticket: '티켓 예매',
    food: '푸드트럭/식음료',
    transport: '교통비/주차비',
    goods: 'MD/굿즈',
    etc: '기타 지출',
  };
  const EXPENSE_CATEGORY_META = [
    { key: 'ticket', label: '티켓', icon: 'ticket-outline' },
    { key: 'food', label: '식음료', icon: 'fast-food-outline' },
    { key: 'transport', label: '교통/주차', icon: 'bus-outline' },
    { key: 'goods', label: '굿즈', icon: 'shirt-outline' },
    { key: 'etc', label: '기타', icon: 'wallet-outline' },
  ];

  const addExpenseEntry = (category) => {
    setExpenseEntries((prev) => [
      ...prev,
      { id: 'entry-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), category, amount: '', memo: '', goodsId: null },
    ]);
  };
  const updateExpenseEntry = (id, field, value) => {
    setExpenseEntries((prev) => prev.map((e) => (e.id === id ? { ...e, [field]: value } : e)));
  };
  const removeExpenseEntry = (id) => {
    setExpenseEntries((prev) => prev.filter((e) => e.id !== id));
  };

  // Team picker states
  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null); // 'home' or 'away'
  const [pickerDivision, setPickerDivision] = useState('all'); // all, k1, k2

  const { translateY: teamTranslateY, panResponder: teamPanResponder } =
    useSwipeDismissModal(() => setPickerVisible(false));

  const { translateY: dateTranslateY, panResponder: datePanResponder } =
    useSwipeDismissModal(() => setDatePickerVisible(false));

  const activeColors = Colors[theme];
  const ink = theme === 'dark' ? '#F2F4F7' : activeColors.brandNavy;
  const onInk = theme === 'dark' ? '#0E1116' : '#FFFFFF';
  const inkFill = theme === 'dark' ? 'rgba(242, 244, 247, 0.12)' : 'rgba(0, 28, 72, 0.06)';
  const isDark = theme === 'dark';

  // Apply autofill data when redirected from Calendar Screen
  useEffect(() => {
    if (autofillData) {
      setDate(autofillData.date || getTodayString());
      setStadium(autofillData.stadium || '');
      setHomeTeam(autofillData.homeTeam || '');
      setAwayTeam(autofillData.awayTeam || '');
      setHomeScore(autofillData.homeScore !== undefined && autofillData.homeScore !== null ? String(autofillData.homeScore) : '0');
      setAwayScore(autofillData.awayScore !== undefined && autofillData.awayScore !== null ? String(autofillData.awayScore) : '0');
      clearAutofill(); // Clear it immediately after loading
    }
  }, [autofillData]);

  // Apply edit log data when editing
  useEffect(() => {
    if (editLogData) {
      setHomeScore(editLogData.homeScore ? String(editLogData.homeScore) : '0');
      setAwayScore(editLogData.awayScore ? String(editLogData.awayScore) : '0');
      setHomeTeam(editLogData.homeTeam || '');
      setAwayTeam(editLogData.awayTeam || '');
      setDate(editLogData.date || getTodayString());
      setStadium(editLogData.stadium || '');
      setRating(editLogData.rating || 0);
      setPhotos(editLogData.photos || (editLogData.photo ? [editLogData.photo] : []));
      setReview(editLogData.review || '');

      const loadedCompanion = editLogData.companion || '혼관';
      if (editLogData.companionFriendIds && editLogData.companionFriendIds.length > 0) {
        // Saved with linked friends - each becomes a restorable slot, but any
        // manually-typed extra name isn't stored separately from the joined
        // display string, so that portion is left blank for re-entry on edit.
        setCompanionChip('친구');
        setCustomCompanionText('');
        setCompanionSlots(editLogData.companionFriendIds.map((fid, i) => ({
          id: 'existing-' + i, mode: 'friend', friendId: fid, customText: '',
        })));
      } else if (['혼관', '친구', '가족', '연인', '기타'].includes(loadedCompanion)) {
        setCompanionChip(loadedCompanion);
        setCustomCompanionText('');
        setCompanionSlots([]);
      } else {
        setCompanionChip('기타');
        setCustomCompanionText(loadedCompanion);
        setCompanionSlots([]);
      }

      setWeather(editLogData.weather || '☀️맑음');
      setRefereeScore(editLogData.refereeScore !== undefined ? editLogData.refereeScore : 50);
      setSelectedGoodsIds(existingGoodsIds || []);

      if (existingExpenses && existingExpenses.length > 0) {
        setExpenseEntries(existingExpenses.map((exp, i) => ({
          id: 'existing-' + (exp.id || i),
          category: exp.category,
          amount: String(exp.amount),
          memo: exp.memo || '',
          goodsId: exp.goodsId || null,
        })));
        setExpenseTrackingEnabled(true);
      }
    }
  // Deliberately keyed on editLogData alone (not existingExpenses/existingGoodsIds) -
  // those are inline arrays App.js recomputes on every render, so depending on them
  // re-ran this effect (and reset the user's in-progress edits) on any unrelated
  // parent re-render while the edit screen was open, not just when opening it.
  }, [editLogData]);

  const validateStep = (currentStep) => {
    if (currentStep === 1) {
      if (!homeTeam || !awayTeam) {
        showAlert('알림', '경기할 양 팀 구단을 선택해주세요.');
        return false;
      }
      if (homeTeam === awayTeam) {
        showAlert('알림', '동일한 구단끼리는 경기를 치를 수 없습니다.');
        return false;
      }
      const scoreH = homeScore.trim();
      const scoreA = awayScore.trim();
      if (scoreH === '' || scoreA === '') {
        showAlert('알림', '경기 점수를 입력해 주세요.');
        return false;
      }
      if (isNaN(parseInt(scoreH)) || isNaN(parseInt(scoreA))) {
        showAlert('알림', '점수는 올바른 숫자 형태로 기입해주세요.');
        return false;
      }
      if (!date.trim()) {
        showAlert('알림', '직관 날짜를 선택해주세요.');
        return false;
      }
      if (existingLog) {
        showAlert('알림', '이미 기록한 경기예요. 그 일지를 수정해 주세요.');
        return false;
      }
    } else if (currentStep === 2) {
      if (rating === 0) {
        showAlert('알림', '이번 경기 직관 경험에 대한 평점 별점을 선택해주세요.');
        return false;
      }
    }
    return true;
  };

  useBack(true, () => {
    if (step > 1) {
      setStep(step - 1);
      return;
    }
    showAlert('작성을 그만둘까요?', '지금까지 입력한 내용은 저장되지 않아요.', [
      { text: '계속 쓰기', style: 'cancel' },
      { text: '나가기', style: 'destructive', onPress: onCancel },
    ]);
  });

  const handleNext = () => {
    if (validateStep(step)) {
      setStep(step + 1);
    }
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  // Tapping a step circle jumps straight there. Going back needs no checks
  // (those steps are already filled in); going forward still validates every
  // step in between so a required field further back can't be skipped.
  const goToStep = (target) => {
    if (target === step) return;
    if (target < step) {
      setStep(target);
      return;
    }
    for (let i = step; i < target; i++) {
      if (!validateStep(i)) return;
    }
    setStep(target);
  };

  const MAX_PHOTOS = isPremium ? 10 : 1;
  const MAX_REVIEW_CHARS = isPremium ? 999 : 200;

  const addPhotoFromGallery = async () => {
    if (photos.length >= MAX_PHOTOS) return;

    try {
      // Multi-select so users can pick several photos in one go instead of
      // re-opening the picker per photo - allowsEditing/aspect are dropped
      // since the crop UI only supports single-selection picks.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: MAX_PHOTOS - photos.length,
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newUris = result.assets.map((a) => a.uri);
        setPhotos((prev) => [...prev, ...newUris].slice(0, MAX_PHOTOS));
      }
    } catch (e) {
      console.error('Image Picker Error:', e);
      showAlert('오류', '이미지를 불러오는 도중 오류가 발생했습니다.');
    }
  };

  const removePhoto = (index) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRegister = () => {
    if (!validateStep(1) || !validateStep(2)) return;

    const slotFriendIds = companionSlots.filter((s) => s.mode === 'friend' && s.friendId).map((s) => s.friendId);
    const slotNames = companionSlots.map((s) => {
      if (s.mode === 'friend') {
        return friends.find((f) => f.id === s.friendId)?.nickname;
      }
      return s.customText.trim();
    }).filter(Boolean);
    const finalCompanion = companionChip === '친구'
      ? (slotNames.join(', ') || '친구')
      : companionChip === '기타'
        ? (customCompanionText.trim() || companionChip)
        : companionChip;

    const newLog = {
      id: editLogData ? editLogData.id : Date.now().toString(),
      homeTeam,
      awayTeam,
      homeScore: parseInt(homeScore.trim() === '' ? '0' : homeScore),
      awayScore: parseInt(awayScore.trim() === '' ? '0' : awayScore),
      date: date.trim(),
      stadium: stadium.trim() || 'K리그 경기장',
      rating,
      photos,
      photo: photos[0] || null,
      review: review.trim(),
      companion: finalCompanion,
      companionFriendIds: companionChip === '친구' ? slotFriendIds : [],
      weather,
      refereeScore,
    };

    // A row left without an amount is not a 0원 expense; drop it.
    const integratedExpenses = expenseEntries.filter((e) => parseInt(e.amount, 10) > 0).map((e, i) => ({
      id: 'exp-' + Date.now() + '-' + i,
      matchId: newLog.id,
      matchTitle: `${homeTeam} VS ${awayTeam}`,
      date: date.trim(),
      category: e.category,
      amount: parseInt(e.amount) || 0,
      memo: e.memo.trim() || EXPENSE_DEFAULT_MEMO[e.category],
      goodsId: e.goodsId || null,
    }));

    onSave(newLog, integratedExpenses, selectedGoodsIds);
  };

  const openTeamPicker = (target) => {
    setPickerTarget(target);
    setPickerVisible(true);
  };

  const selectTeam = (teamName) => {
    if (pickerTarget === 'home') {
      setHomeTeam(teamName);
      if (TEAM_STADIUMS[teamName]) {
        setStadium(TEAM_STADIUMS[teamName]);
      }
    } else if (pickerTarget === 'away') {
      setAwayTeam(teamName);
    }
    setPickerVisible(false);
  };

  const STEPS = ['경기', '직관', '그날 기록'];
  // A goods item registered mid-diary is also marked as worn that day.
  const goodsForm = (
    <GoodsModal
      visible={newGoodsModalVisible}
      onClose={() => setNewGoodsModalVisible(false)}
      theme={theme}
      editingGoods={null}
      onSave={(goodsItem) => {
        if (onSaveGoods) onSaveGoods(goodsItem, []);
        setSelectedGoodsIds((prev) => [...prev, goodsItem.id]);
        setNewGoodsModalVisible(false);
      }}
    />
  );

  const renderStepper = () => (
    <View style={[styles.stepperContainer, { borderBottomColor: activeColors.dividerColor }]}>
      <View style={styles.stepSegRow} accessibilityRole="tablist">
        {STEPS.map((label, index) => {
          const s = index + 1;
          const done = step >= s;
          return (
            <Pressable
              key={label}
              onPress={() => goToStep(s)}
              style={styles.stepSeg}
              accessibilityRole="tab"
              accessibilityLabel={`${s}단계 ${label}`}
              accessibilityState={{ selected: step === s }}
            >
              <View style={[styles.stepSegBar, { backgroundColor: done ? ink : activeColors.bgTag }]} />
              <Text style={[styles.stepSegLabel, { color: step === s ? ink : activeColors.textMuted, fontWeight: step === s ? '900' : '700' }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  const showK1 = pickerDivision === 'all' || pickerDivision === 'k1';
  const showK2 = pickerDivision === 'all' || pickerDivision === 'k2';

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      {renderStepper()}

      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        
        {/* Three steps: the match, the experience, then optional details. */}
        {step === 1 && entryMode === 'pick' && (
          <View style={styles.stepWrapper}>
            <Text style={[styles.stepTitleText, { color: ink }]}>어떤 경기였나요?</Text>
            <Text style={[styles.pickLabel, { color: activeColors.textMuted }]}>다녀온 경기 · 아직 기록 안 함</Text>
            {recentGames.map((m) => {
              const isHome = m.home === myTeam.trim();
              const opponent = isHome ? m.away : m.home;
              return (
                <PressableScale
                  key={m.id}
                  onPress={() => applyMatch(m)}
                  scaleTo={0.98}
                  style={[styles.pickCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                  accessibilityLabel={`${shortDay(m.date)} ${opponent} ${isHome ? '홈' : '원정'} 경기 고르기`}
                >
                  <TeamBadge teamName={opponent} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pickTitle, { color: ink }]} numberOfLines={1}>vs {opponent}</Text>
                    <Text style={[styles.pickMeta, { color: activeColors.textMuted }]} numberOfLines={1}>
                      {shortDay(m.date)} · {isHome ? '홈' : '원정'}{m.stadium ? ` · ${m.stadium}` : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={activeColors.textMuted} />
                </PressableScale>
              );
            })}
            <TouchableOpacity
              style={[styles.pickFind, { borderColor: activeColors.borderColor }]}
              onPress={() => { setEntryMode('form'); openDatePicker(); }}
              accessibilityRole="button"
            >
              <Ionicons name="calendar-outline" size={18} color={activeColors.textBody} />
              <Text style={[styles.pickFindText, { color: activeColors.textBody }]}>다른 경기 찾기</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.pickManual} onPress={() => setEntryMode('form')} accessibilityRole="button">
              <Text style={[styles.pickManualText, { color: activeColors.textMuted }]}>직접 입력할게요</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 1 && entryMode === 'form' && (
          <View style={styles.stepWrapper}>
            {!fromSchedule && (
            <View style={styles.formTitleRow}>
              <Text style={[styles.stepTitleText, { color: ink, marginBottom: 0 }]}>어떤 경기였나요?</Text>
              {recentGames.length > 0 && (
                <TouchableOpacity onPress={() => setEntryMode('pick')} hitSlop={10} accessibilityRole="button">
                  <Text style={[styles.pickBack, { color: ink }]}>최근 경기에서 고르기</Text>
                </TouchableOpacity>
              )}
            </View>
            )}

            {!fromSchedule && dayGames.length > 0 && (
              <View>
                <Text style={[styles.pickLabel, { color: activeColors.textMuted }]}>{shortDay(date)} 경기</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayGames}>
                  {[...dayGames].sort((x, y) => dayRank(y) - dayRank(x)).map((m) => {
                    const on = m.home === homeTeam && m.away === awayTeam;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => applyMatch(m)}
                        style={[styles.dayGame, { borderColor: on ? ink : activeColors.borderColor, backgroundColor: on ? inkFill : activeColors.bgCard }]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.dayGameText, { color: on ? ink : activeColors.textBody }]} numberOfLines={1}>
                          {m.home.replace(/ FC.*$/, '')} vs {m.away.replace(/ FC.*$/, '')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {/* Scoreboard Widget UI */}
            <View style={[styles.scoreBoardCard, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              {/* Home Team Side */}
              <View style={styles.teamCol}>
                <TouchableOpacity
                  style={[styles.teamSelectBtn, { backgroundColor: activeColors.bgTag }]}
                  onPress={() => openTeamPicker('home')}
                >
                  {homeTeam ? (
                    <View style={styles.selectedTeamInfo}>
                      <TeamBadge teamName={homeTeam} size={28} />
                      <Text style={[styles.selectedTeamName, { color: activeColors.textBody }]}>{homeTeam}</Text>
                    </View>
                  ) : (
                    <Text style={[styles.selectPlaceholder, { color: activeColors.textMuted }]}>홈팀 선택</Text>
                  )}
                </TouchableOpacity>
                <TextInput
                  style={[styles.scoreInput, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
                  keyboardType="numeric"
                  placeholder="-"
                  placeholderTextColor={activeColors.textMuted}
                  value={homeScore}
                  onChangeText={setHomeScore}
                  accessibilityLabel={'홈팀 점수'}
                  maxLength={2}
                  selectTextOnFocus
                />
              </View>

              <Text style={[styles.vsSeparator, { color: ink }]}>:</Text>

              {/* Away Team Side */}
              <View style={styles.teamCol}>
                <TouchableOpacity
                  style={[styles.teamSelectBtn, { backgroundColor: activeColors.bgTag }]}
                  onPress={() => openTeamPicker('away')}
                >
                  {awayTeam ? (
                    <View style={styles.selectedTeamInfo}>
                      <TeamBadge teamName={awayTeam} size={28} />
                      <Text style={[styles.selectedTeamName, { color: activeColors.textBody }]}>{awayTeam}</Text>
                    </View>
                  ) : (
                    <Text style={[styles.selectPlaceholder, { color: activeColors.textMuted }]}>원정팀 선택</Text>
                  )}
                </TouchableOpacity>
                <TextInput
                  style={[styles.scoreInput, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
                  keyboardType="numeric"
                  placeholder="-"
                  placeholderTextColor={activeColors.textMuted}
                  value={awayScore}
                  onChangeText={setAwayScore}
                  accessibilityLabel={'원정팀 점수'}
                  maxLength={2}
                  selectTextOnFocus
                />
              </View>
            </View>

            {existingLog && (
              <View style={[styles.dupNote, { backgroundColor: isDark ? 'rgba(245, 179, 1, 0.14)' : '#FFFAEB' }]}>
                <Text style={[styles.dupText, { color: isDark ? '#FEC84B' : '#93370D' }]}>이미 기록한 경기예요</Text>
                {onViewLog && (
                  <TouchableOpacity onPress={() => onViewLog(existingLog.id)} hitSlop={10} accessibilityRole="button">
                    <Text style={[styles.dupLink, { color: isDark ? '#FEC84B' : '#93370D' }]}>일지 보기</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody }]}>날짜</Text>
              <TouchableOpacity
                style={[
                  styles.formInput,
                  {
                    backgroundColor: activeColors.bgInput,
                    borderColor: activeColors.borderColor,
                    justifyContent: 'space-between',
                    flexDirection: 'row',
                    alignItems: 'center',
                  }
                ]}
                onPress={openDatePicker}
              >
                <Text style={{ color: date ? activeColors.textBody : activeColors.textMuted, fontSize: 13, fontWeight: '600' }}>
                  {date || '직관 날짜를 선택해주세요'}
                </Text>
                <Ionicons name="calendar-outline" size={18} color={activeColors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody }]}>경기장</Text>
              <TextInput
                style={[styles.formInput, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
                placeholder="홈팀을 고르면 자동으로 채워져요"
                placeholderTextColor={activeColors.textMuted}
                value={stadium}
                onChangeText={setStadium}
              />
            </View>

          </View>
        )}

        {step === 2 && (
          <View style={styles.stepWrapper}>
            <Text style={[styles.stepTitleText, { color: ink }]}>직관은 어땠나요?</Text>

            {/* Stars Rating Selector */}
            <View style={styles.starsSelectorArea}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 12 }]}>별점</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((starVal) => (
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`별점 ${starVal}점`}
                    key={starVal}
                    onPress={() => setRating(starVal)}
                    style={styles.starTouch}
                  >
                    <Ionicons
                      name={rating >= starVal ? 'star' : 'star-outline'}
                      size={36}
                      color={Accent.orange}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Photo upload container */}
            <View style={styles.photoUploadArea}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 8 }]}>
                사진 {photos.length}/{MAX_PHOTOS}
              </Text>
              {photos.length === 0 ? (
                <TouchableOpacity
                  style={[styles.photoPlaceholderBox, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor }]}
                  onPress={addPhotoFromGallery}
                >
                  <Ionicons name="camera-outline" size={28} color={activeColors.textMuted} />
                  <Text style={[styles.photoPlaceholderText, { color: activeColors.textMuted, marginTop: 4 }]}>사진 추가</Text>
                </TouchableOpacity>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoThumbRow}>
                  {photos.map((uri, index) => (
                    <View key={`${uri}-${index}`} style={styles.photoThumbContainer}>
                      <Image source={{ uri }} style={styles.photoThumb} />
                      <TouchableOpacity
                        style={styles.photoClearBtn}
                        onPress={() => removePhoto(index)}
                      >
                        <Text style={styles.photoClearText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                  {photos.length < MAX_PHOTOS && (
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="사진 추가"
                      style={[styles.photoAddTile, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor }]}
                      onPress={addPhotoFromGallery}
                    >
                      <Ionicons name="add" size={24} color={activeColors.textMuted} />
                    </TouchableOpacity>
                  )}
                </ScrollView>
              )}
            </View>

            <View style={styles.inputGroup}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={[styles.inputLabel, { color: activeColors.textBody }]}>소감</Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: activeColors.textMuted }}>
                  {review.length}/{MAX_REVIEW_CHARS}
                </Text>
              </View>
              <TextInput
                style={[
                  styles.formTextarea,
                  {
                    backgroundColor: activeColors.bgInput,
                    borderColor: activeColors.borderColor,
                    color: activeColors.textBody,
                  },
                ]}
                placeholder="선수 활약, 경기장 분위기, 기억하고 싶은 순간"
                placeholderTextColor={activeColors.textMuted}
                multiline={true}
                numberOfLines={5}
                maxLength={MAX_REVIEW_CHARS}
                value={review}
                onChangeText={(text) => setReview(text.slice(0, MAX_REVIEW_CHARS))}
                textAlignVertical="top"
              />
            </View>
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepWrapper}>
            <Text style={[styles.stepTitleText, { color: ink }]}>그날의 기록</Text>
            <Text style={[styles.stepDescText, { color: activeColors.textMuted }]}>모두 선택이에요. 없으면 바로 저장하세요.</Text>
            {/* Weather Selection */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 8 }]}>날씨</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {['☀️맑음', '☁️흐림', '🌧️비', '❄️눈'].map((wOpt) => {
                  const isActive = weather === wOpt;
                  return (
                    <TouchableOpacity
                      key={wOpt}
                      style={[
                        styles.weatherBtn,
                        {
                          flex: 1,
                          flexDirection: 'row',
                          gap: 4,
                          height: 44,
                          borderRadius: 8,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderWidth: 1.5,
                          borderColor: isActive ? ink : activeColors.borderColor,
                          backgroundColor: isActive ? inkFill : activeColors.bgTag,
                        }
                      ]}
                      onPress={() => setWeather(wOpt)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: isActive }}
                    >
                      <Ionicons name={WEATHER_ICONS[wOpt]} size={16} color={isActive ? ink : activeColors.textMuted} />
                      <Text style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: isActive ? ink : activeColors.textBody
                      }}>
                        {wOpt.replace(/^[^\p{L}]+/u, '')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Companion Chips Selection */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 8 }]}>함께 간 사람</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {['혼관', '친구', '가족', '연인', '기타'].map((cOpt) => {
                  const isActive = companionChip === cOpt;
                  return (
                    <TouchableOpacity
                      key={cOpt}
                      style={{
                        paddingHorizontal: 16,
                        height: 40,
                        borderRadius: 8,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1.5,
                        borderColor: isActive ? ink : activeColors.borderColor,
                        backgroundColor: isActive ? inkFill : activeColors.bgTag,
                      }}
                      onPress={() => {
                        setCompanionChip(cOpt);
                        if (cOpt !== '기타' && cOpt !== '친구') {
                          setCustomCompanionText('');
                        }
                        if (cOpt !== '친구') {
                          setCompanionSlots([]);
                          setFriendListOpen(false);
                        }
                      }}
                    >
                      <Text style={{
                        fontSize: 13,
                        fontWeight: '700',
                        color: isActive ? ink : activeColors.textBody
                      }}>
                        {cOpt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {companionChip === '친구' && (
                <View style={{ marginTop: 10, gap: 8 }}>
                  {companionSlots.map((slot) => {
                    const friend = slot.mode === 'friend' ? friends.find((f) => f.id === slot.friendId) : null;
                    return (
                      <View key={slot.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          height: 44,
                          paddingHorizontal: 14,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderColor: activeColors.borderColor,
                          backgroundColor: friend ? activeColors.bgTag : activeColors.bgInput,
                        }}>
                          <Ionicons name={friend ? 'person' : 'create-outline'} size={15} color={friend ? ink : activeColors.textMuted} />
                          {friend ? (
                            <>
                              <Text style={{ flex: 1, fontSize: 13, fontWeight: '800', color: activeColors.textBody }} numberOfLines={1}>{friend.nickname}</Text>
                              <Text style={{ fontSize: 11, fontWeight: '700', color: activeColors.textMuted }}>앱 친구</Text>
                            </>
                          ) : (
                            <TextInput
                              style={{ flex: 1, fontSize: 13, fontWeight: '700', color: activeColors.textBody, padding: 0 }}
                              placeholder="함께 간 사람 이름 (예: 김철수)"
                              placeholderTextColor={activeColors.textMuted}
                              value={slot.customText}
                              onChangeText={(t) => updateCompanionSlot(slot.id, { customText: t })}
                              autoFocus={slot.id === focusSlotId}
                              // The keyboard's enter key opens the next name row.
                              returnKeyType="next"
                              submitBehavior="submit"
                              onSubmitEditing={() => (slot.customText.trim() ? addCompanionSlot() : Keyboard.dismiss())}
                              maxLength={20}
                              accessibilityLabel="동행 이름"
                            />
                          )}
                        </View>
                        <TouchableOpacity accessibilityRole="button" accessibilityLabel="삭제" onPress={() => removeCompanionSlot(slot.id)} style={{ padding: 4 }}>
                          <Ionicons name="close-circle" size={20} color={activeColors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    );
                  })}

                  {/* Picking an app friend and typing a name are two separate, labelled buttons. */}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {[
                      { key: 'friend', icon: 'people-outline', label: '친구 불러오기', onPress: () => { Keyboard.dismiss(); setFriendListOpen((v) => !v); }, active: friendListOpen },
                      { key: 'type', icon: 'create-outline', label: '이름 직접 입력', onPress: addCompanionSlot, active: false },
                    ].map((b) => (
                      <TouchableOpacity
                        key={b.key}
                        onPress={b.onPress}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          height: 44,
                          borderRadius: 10,
                          borderWidth: 1.5,
                          borderStyle: b.active ? 'solid' : 'dashed',
                          borderColor: activeColors.brandRed,
                          backgroundColor: 'rgba(238, 50, 36, 0.05)',
                        }}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityState={b.key === 'friend' ? { expanded: friendListOpen } : undefined}
                      >
                        <Ionicons name={b.icon} size={16} color={activeColors.brandRed} />
                        <Text style={{ fontSize: 13, fontWeight: '800', color: activeColors.brandRed }}>{b.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  {friendListOpen && (() => {
                    const picked = companionSlots.filter((s) => s.mode === 'friend').map((s) => s.friendId);
                    const available = friends.filter((f) => !picked.includes(f.id));
                    return (
                      <View style={{ padding: 6, borderRadius: 8, borderWidth: 1.5, backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }}>
                        {available.length === 0 ? (
                          <Text style={{ paddingVertical: 10, paddingHorizontal: 8, fontSize: 12, fontWeight: '700', color: activeColors.textMuted, lineHeight: 17 }}>
                            {friends.length === 0
                              ? '아직 추가된 친구가 없어요.\n마이페이지 > 친구에서 추가하거나, 이름을 직접 입력하세요.'
                              : '불러올 친구를 모두 추가했어요.'}
                          </Text>
                        ) : available.map((f) => (
                          <TouchableOpacity key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 8 }} onPress={() => addFriendSlot(f.id)}>
                            <Ionicons name="person-add-outline" size={15} color={ink} />
                            <Text style={{ fontSize: 13, fontWeight: '700', color: activeColors.textBody }}>{f.nickname}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    );
                  })()}
                </View>
              )}

              {companionChip === '기타' && (
                <View style={{ marginTop: 10 }}>
                  <TextInput
                    style={[styles.formInput, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, color: activeColors.textBody }]}
                    placeholder="누구와 함께 하셨는지 입력해주세요"
                    placeholderTextColor={activeColors.textMuted}
                    value={customCompanionText}
                    onChangeText={setCustomCompanionText}
                    maxLength={20}
                  />
                </View>
              )}
            </View>

            {/* Worn Goods - picking happens in a modal styled like the
                굿즈보관함 grid (image + name) so the user can see what each
                item actually looks like. If nothing's registered yet, a
                button opens the same add-goods form used in 마이페이지 so the
                user isn't forced to leave the diary flow to register one. */}
            <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 8 }]}>착용한 굿즈</Text>
                <View style={{ borderWidth: 1.5, borderRadius: 10, padding: 12, backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }}>

                {goods.length === 0 && (
                  <Text style={{ fontSize: 12, fontWeight: '600', color: activeColors.textMuted, marginBottom: 10 }}>
                    아직 등록한 굿즈가 없어요.
                  </Text>
                )}

                {selectedGoodsIds.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    {goods.filter((item) => selectedGoodsIds.includes(item.id)).map((item) => (
                      <View key={item.id} style={styles.selectedGoodsChip}>
                        {item.photo_url ? (
                          <Image source={{ uri: item.photo_url }} style={styles.selectedGoodsChipImage} />
                        ) : (
                          <View style={[styles.selectedGoodsChipImage, styles.goodsImagePlaceholder, { backgroundColor: activeColors.bgTag }]}>
                            <Ionicons name="shirt-outline" size={14} color={activeColors.textMuted} />
                          </View>
                        )}
                        <Text style={{ fontSize: 12, fontWeight: '700', color: activeColors.textBody, maxWidth: 90 }} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <TouchableOpacity accessibilityRole="button" accessibilityLabel="삭제" onPress={() => setSelectedGoodsIds((prev) => prev.filter((id) => id !== item.id))}>
                          <Ionicons name="close-circle" size={16} color={activeColors.textMuted} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  onPress={() => (goods.length > 0 ? setGoodsPickerVisible(true) : setNewGoodsModalVisible(true))}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    height: 44,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: activeColors.borderColor,
                    backgroundColor: activeColors.bgTag,
                  }}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={16} color={ink} />
                  <Text style={{ fontSize: 13, fontWeight: '800', color: ink }}>
                    {goods.length > 0 ? '굿즈 보관함에서 선택' : '굿즈 등록하기'}
                  </Text>
                </TouchableOpacity>
                </View>
              </View>

            <Modal
              visible={goodsPickerVisible}
              animationType="slide"
              onRequestClose={() => setGoodsPickerVisible(false)}
            >
              <SafeAreaView style={[webContentWidth, { flex: 1, backgroundColor: activeColors.bgApp }]}>
                <View style={[styles.goodsPickerHeader, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
                  <View style={styles.goodsPickerHeaderBtn} />
                  <Text style={[styles.goodsPickerHeaderTitle, { color: activeColors.brandNavy }]}>굿즈 보관함</Text>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="닫기"
                    onPress={() => setGoodsPickerVisible(false)}
                    style={styles.goodsPickerHeaderBtn}
                  >
                    <Ionicons name="close" size={22} color={activeColors.textBody} />
                  </TouchableOpacity>
                </View>
                <ScrollView style={{ backgroundColor: activeColors.bgBody }} contentContainerStyle={{ padding: 16 }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                    <TouchableOpacity
                      style={styles.goodsGridItem}
                      activeOpacity={0.8}
                      onPress={() => setNewGoodsModalVisible(true)}
                      accessibilityRole="button"
                      accessibilityLabel="새 굿즈 등록"
                    >
                      <View style={[styles.goodsGridImageWrap, styles.goodsImagePlaceholder, { borderStyle: 'dashed', borderColor: activeColors.borderColor, backgroundColor: activeColors.bgTag }]}>
                        <Ionicons name="add" size={28} color={ink} />
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: ink, marginTop: 4, textAlign: 'center' }} numberOfLines={1}>
                        새 굿즈 등록
                      </Text>
                    </TouchableOpacity>
                    {goods.map((item) => {
                      const isActive = selectedGoodsIds.includes(item.id);
                      return (
                        <TouchableOpacity
                          key={item.id}
                          style={styles.goodsGridItem}
                          activeOpacity={0.8}
                          onPress={() => {
                            setSelectedGoodsIds((prev) =>
                              prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
                            );
                          }}
                        >
                          <View style={[styles.goodsGridImageWrap, { borderColor: isActive ? ink : activeColors.borderColor }]}>
                            {item.photo_url ? (
                              <Image source={{ uri: item.photo_url }} style={styles.goodsGridImage} />
                            ) : (
                              <View style={[styles.goodsGridImage, styles.goodsImagePlaceholder, { backgroundColor: activeColors.bgTag }]}>
                                <Ionicons name="shirt-outline" size={26} color={activeColors.textMuted} />
                              </View>
                            )}
                            {isActive && (
                              <View style={[styles.goodsCheckOverlay, { backgroundColor: activeColors.brandRed }]}>
                                <Ionicons name="checkmark" size={14} color="#ffffff" />
                              </View>
                            )}
                          </View>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: activeColors.textBody, marginTop: 4, textAlign: 'center' }} numberOfLines={1}>
                            {item.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
                <View style={{ padding: 16, backgroundColor: activeColors.bgBody }}>
                  <TouchableOpacity
                    style={[styles.nextBtn, { backgroundColor: activeColors.brandNavy }]}
                    onPress={() => setGoodsPickerVisible(false)}
                  >
                    <Text style={styles.nextBtnText}>완료 ({selectedGoodsIds.length}개 선택)</Text>
                  </TouchableOpacity>
                </View>
              </SafeAreaView>
              {/* Inside the picker so the form opens above it (iOS cannot show a sibling modal). */}
              {goodsPickerVisible && goodsForm}
            </Modal>

            {!goodsPickerVisible && goodsForm}

            {/* Referee Evaluation Slider */}
            <View style={styles.inputGroup}>
              <Text style={[styles.inputLabel, { color: activeColors.textBody, marginBottom: 8 }]}>
                심판 판정 {refereeScore}점
              </Text>
              
              {/* Status comment bubble */}
              {(() => {
                const status = getRefereeStatus(refereeScore);
                return (
                  <View style={{
                    backgroundColor: activeColors.bgTag,
                    padding: 12,
                    borderRadius: 8,
                    marginBottom: 16,
                    borderWidth: 1,
                    borderColor: activeColors.borderColor,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}>
                    <Text style={{ fontSize: 24 }}>{status.emoji}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: activeColors.textMuted }}>
                        {status.area}
                      </Text>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: activeColors.textBody, marginTop: 2 }}>
                        {status.text}
                      </Text>
                    </View>
                  </View>
                );
              })()}

              {/* Slider: a tap sets the score, a horizontal drag adjusts it, and a
                  vertical swipe is left to the page so scrolling never moves it. */}
              <View
                style={styles.sliderTouch}
                onLayout={(e) => { sliderWidthRef.current = e.nativeEvent.layout.width - 24 || 250; }}
                {...sliderResponder.panHandlers}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="심판 판정 점수"
                accessibilityValue={{ min: 0, max: 100, now: refereeScore }}
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(e) => setRefereeScore((v) => Math.max(0, Math.min(100, v + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))}
              >
                {/* Not touchable, so the touch position is always measured from sliderTouch. */}
                <View style={styles.sliderTrackArea} pointerEvents="none">
                  <View style={[styles.sliderTrack, { backgroundColor: activeColors.bgTag }]} />
                  <View style={[styles.sliderTrack, { position: 'absolute', left: 0, width: `${refereeScore}%`, backgroundColor: ink }]} />
                  <View style={[styles.sliderThumb, { left: `${refereeScore}%`, backgroundColor: activeColors.bgCard, borderColor: ink }]} />
                </View>
              </View>

              {/* Min Max Labels */}
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={{ fontSize: 10, color: activeColors.textMuted, fontWeight: '700' }}>0 (최악)</Text>
                <Text style={{ fontSize: 10, color: activeColors.textMuted, fontWeight: '700' }}>50 (보통)</Text>
                <Text style={{ fontSize: 10, color: activeColors.textMuted, fontWeight: '700' }}>100 (최고)</Text>
              </View>
            </View>

            {/* Master ON/OFF switch for expense tracking */}
            <View style={[styles.expenseToggleRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              <Text style={[styles.rowLabelText, { color: activeColors.textBody, marginBottom: 0 }]}>이날 쓴 돈도 기록하기</Text>
              <Switch
                value={expenseTrackingEnabled}
                onValueChange={(value) => {
                  setExpenseTrackingEnabled(value);
                  if (!value) {
                    setExpenseEntries([]);
                  }
                }}
                trackColor={{ false: activeColors.bgTag, true: isDark ? activeColors.brandRed : activeColors.brandNavy }}
                thumbColor="#ffffff"
                activeThumbColor="#ffffff"
              />
            </View>

            {!expenseTrackingEnabled ? null : (
              <>
            {/* One ledger: every expense is a row, any category can be added
                again from the chips under it, and the total sits at the bottom. */}
            {expenseEntries.length > 0 && (
              <View style={[styles.ledger, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                {expenseEntries.map((entry, idx) => {
                  const cat = EXPENSE_CATEGORY_META.find((c) => c.key === entry.category) || EXPENSE_CATEGORY_META[4];
                  return (
                    <View key={entry.id} style={[styles.ledgerRow, idx > 0 && { borderTopWidth: 1, borderTopColor: activeColors.dividerColor }]}>
                      <View style={[styles.ledgerIcon, { backgroundColor: activeColors.bgTag }]}>
                        <Ionicons name={cat.icon} size={18} color={ink} />
                      </View>
                      <View style={styles.ledgerMain}>
                        <Text style={[styles.ledgerCat, { color: activeColors.textMuted }]}>{cat.label}</Text>
                        <TextInput
                          style={[styles.ledgerMemo, { color: activeColors.textBody }]}
                          placeholder="메모 입력"
                          placeholderTextColor={activeColors.textMuted}
                          value={entry.memo}
                          onChangeText={(t) => updateExpenseEntry(entry.id, 'memo', t)}
                          accessibilityLabel={`${cat.label} 메모`}
                        />
                      </View>
                      <View style={[styles.ledgerAmountBox, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgInput }]}>
                        <TextInput
                          style={[styles.ledgerAmount, { color: activeColors.textBody }]}
                          keyboardType="number-pad"
                          placeholder="0"
                          placeholderTextColor={activeColors.textMuted}
                          value={entry.amount}
                          onChangeText={(t) => updateExpenseEntry(entry.id, 'amount', t.replace(/[^0-9]/g, ''))}
                          maxLength={8}
                          accessibilityLabel={`${cat.label} 금액`}
                        />
                        <Text style={[styles.ledgerWon, { color: activeColors.textMuted }]}>원</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => removeExpenseEntry(entry.id)}
                        style={styles.ledgerDelete}
                        accessibilityRole="button"
                        accessibilityLabel={`${cat.label} 지출 삭제`}
                      >
                        <Ionicons name="close" size={18} color={activeColors.textMuted} />
                      </TouchableOpacity>
                    </View>
                  );
                })}
                <View style={[styles.ledgerTotal, { borderTopColor: activeColors.borderColor }]}>
                  <Text style={[styles.ledgerTotalLabel, { color: activeColors.textBody }]}>합계</Text>
                  <Text style={[styles.ledgerTotalValue, { color: ink }]}>
                    {expenseEntries.reduce((sum, e) => sum + (parseInt(e.amount, 10) || 0), 0).toLocaleString('ko-KR')}원
                  </Text>
                </View>
              </View>
            )}

            <Text style={[styles.ledgerAddLabel, { color: activeColors.textMuted }]}>
              {expenseEntries.length > 0 ? '항목 추가' : '항목을 눌러 추가하세요'}
            </Text>
            <View style={styles.spendingChipsRow}>
              {EXPENSE_CATEGORY_META.map((cat) => (
                <TouchableOpacity
                  key={cat.key}
                  style={[styles.spendingChip, styles.ledgerChip, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                  onPress={() => addExpenseEntry(cat.key)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`${cat.label} 지출 추가`}
                >
                  <Ionicons name="add" size={16} color={ink} />
                  <Text style={[styles.spendingChipText, { color: activeColors.textBody }]}>{cat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
              </>
            )}
          </View>
        )}

        {/* Dynamic Wizard Footer Navigation */}
        <View style={styles.footerRow}>
          {step > 1 ? (
            <TouchableOpacity
              style={[styles.navBtn, { backgroundColor: activeColors.bgTag, flex: 1 }]}
              onPress={handlePrev}
            >
              <Text style={[styles.navBtnText, { color: activeColors.textBody }]}>이전</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.navBtn, { backgroundColor: activeColors.bgTag, flex: 1 }]}
              onPress={onCancel}
            >
              <Text style={[styles.navBtnText, { color: activeColors.textBody }]}>취소</Text>
            </TouchableOpacity>
          )}

          {step === 1 && entryMode === 'pick' ? null : step < 3 ? (
            <TouchableOpacity
              style={[styles.nextBtn, { backgroundColor: activeColors.brandNavy, flex: 2 }]}
              onPress={handleNext}
            >
              <Text style={styles.nextBtnText}>다음</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.submitBtn, { backgroundColor: activeColors.brandRed, flex: 2 }]}
              onPress={handleRegister}
            >
              <Text style={styles.submitBtnText}>저장</Text>
            </TouchableOpacity>
          )}
        </View>
        {step === 2 && (
          <TouchableOpacity onPress={handleRegister} style={styles.skipSave} accessibilityRole="button">
            <Text style={[styles.skipSaveText, { color: activeColors.textMuted }]}>세부 기록 없이 저장</Text>
          </TouchableOpacity>
        )}

      </ScrollView>

      {/* Team Picker Overlay Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={pickerVisible}
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: teamTranslateY }] }]}>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 }} {...teamPanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            <Text style={[styles.modalTitle, { color: activeColors.brandNavy }]}>구단 선택</Text>

            {/* Picker Division Toggle */}
            <View style={[styles.toggleContainer, { backgroundColor: activeColors.bgInput, borderColor: activeColors.borderColor, marginBottom: 15 }]}>
              <TouchableOpacity
                style={[styles.toggleBtn, pickerDivision === 'all' && { backgroundColor: activeColors.bgTag }]}
                onPress={() => setPickerDivision('all')}
              >
                <Text style={[styles.toggleBtnText, { color: pickerDivision === 'all' ? activeColors.textBody : activeColors.textMuted }]}>
                  전체
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, pickerDivision === 'k1' && { backgroundColor: activeColors.bgTag }]}
                onPress={() => setPickerDivision('k1')}
              >
                <Text style={[styles.toggleBtnText, { color: pickerDivision === 'k1' ? activeColors.textBody : activeColors.textMuted }]}>
                  K리그 1
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.toggleBtn, pickerDivision === 'k2' && { backgroundColor: activeColors.bgTag }]}
                onPress={() => setPickerDivision('k2')}
              >
                <Text style={[styles.toggleBtnText, { color: pickerDivision === 'k2' ? activeColors.textBody : activeColors.textMuted }]}>
                  K리그 2
                </Text>
              </TouchableOpacity>
            </View>

            {/* Team Scroll Area */}
            <ScrollView style={{ maxHeight: 300 }}>
              {showK1 && (
                <View style={styles.pickerLeagueSection}>
                  <Text style={[styles.pickerLeagueTitle, { color: activeColors.textMuted }]}>K리그 1</Text>
                  <View style={styles.pickerGrid}>
                    {LEAGUE_TEAMS.K1.map((name) => (
                      <TouchableOpacity
                        key={name}
                        style={[styles.pickerTeamCard, { backgroundColor: activeColors.bgTag }]}
                        onPress={() => selectTeam(name)}
                      >
                        <TeamBadge teamName={name} size={20} />
                        <Text style={[styles.pickerTeamText, { color: activeColors.textBody }]}>{name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}

              {showK2 && (
                <View style={styles.pickerLeagueSection}>
                  <Text style={[styles.pickerLeagueTitle, { color: activeColors.textMuted }]}>K리그 2</Text>
                  <View style={styles.pickerGrid}>
                    {LEAGUE_TEAMS.K2.map((name) => (
                      <TouchableOpacity
                        key={name}
                        style={[styles.pickerTeamCard, { backgroundColor: activeColors.bgTag }]}
                        onPress={() => selectTeam(name)}
                      >
                        <TeamBadge teamName={name} size={20} />
                        <Text style={[styles.pickerTeamText, { color: activeColors.textBody }]}>{name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { backgroundColor: activeColors.bgTag, marginTop: 15 }]}
              onPress={() => setPickerVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: activeColors.textBody }]}>닫기</Text>
            </TouchableOpacity>
            <BottomInset />
          </Animated.View>
        </View>
      </Modal>

      {/* Date Picker Overlay Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={datePickerVisible}
        onRequestClose={() => setDatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View style={[styles.modalSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: dateTranslateY }] }]}>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 }} {...datePanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            <Text style={[styles.modalTitle, { color: activeColors.brandNavy }]}>직관 날짜 선택</Text>

            {/* Picker Month Navigation */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15, paddingHorizontal: 10 }}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전"
                onPress={() => {
                  const y = pickerCalendarDate.getFullYear();
                  const m = pickerCalendarDate.getMonth();
                  setPickerCalendarDate(new Date(y, m - 1, 1));
                }}
                style={{ padding: 8 }}
              >
                <Ionicons name="chevron-back" size={20} color={activeColors.textBody} />
              </TouchableOpacity>
              <Text style={{ fontSize: 15, fontWeight: '800', color: activeColors.textBody }}>
                {pickerCalendarDate.getFullYear()}년 {(pickerCalendarDate.getMonth() + 1)}월
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="다음"
                onPress={() => {
                  const y = pickerCalendarDate.getFullYear();
                  const m = pickerCalendarDate.getMonth();
                  setPickerCalendarDate(new Date(y, m + 1, 1));
                }}
                style={{ padding: 8 }}
              >
                <Ionicons name="chevron-forward" size={20} color={activeColors.textBody} />
              </TouchableOpacity>
            </View>

            {/* Calendar Weekday Labels */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
              {['일', '월', '화', '수', '목', '금', '토'].map((wd, index) => (
                <View key={wd} style={{ width: '14.28%', alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: index === 0 ? '#E30613' : index === 6 ? (theme === 'dark' ? '#5B8DEF' : '#0047A0') : activeColors.textMuted }}>
                    {wd}
                  </Text>
                </View>
              ))}
            </View>

            {/* Calendar Grid cells wrapper */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: '100%' }}>
              {renderPickerCalendarCells()}
            </View>

            <TouchableOpacity
              style={[styles.modalCloseBtn, { backgroundColor: activeColors.bgTag, marginTop: 20 }]}
              onPress={() => setDatePickerVisible(false)}
            >
              <Text style={[styles.modalCloseBtnText, { color: activeColors.textBody }]}>닫기</Text>
            </TouchableOpacity>
            <BottomInset />
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const redesign = {
  pickLabel: { fontSize: 13, fontWeight: '700', marginTop: 4, marginBottom: 8 },
  pickCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, minHeight: 68, marginBottom: 8 },
  pickTitle: { fontSize: 16, fontWeight: '800' },
  pickMeta: { fontSize: 13, fontWeight: '600', marginTop: 2 },
  pickFind: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 52, borderWidth: 1, borderStyle: 'dashed', borderRadius: 14, marginTop: 4 },
  pickFindText: { fontSize: 15, fontWeight: '700' },
  pickManual: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 12, marginTop: 4 },
  pickManualText: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  formTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  pickBack: { fontSize: 13, fontWeight: '800' },
  dayGames: { gap: 8, paddingBottom: 12 },
  dayGame: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  dayGameText: { fontSize: 13, fontWeight: '700' },
  dupNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 12, paddingHorizontal: 14, minHeight: 48, marginBottom: 12 },
  dupText: { fontSize: 14, fontWeight: '700' },
  dupLink: { fontSize: 14, fontWeight: '800', textDecorationLine: 'underline' },
  stepCircle: { borderWidth: 0 },
  scrollContainer: { padding: 16 },
  stepTitleText: { fontSize: 22, fontWeight: '900', letterSpacing: -0.3, marginBottom: 8 },
  stepSegRow: { flexDirection: 'row', gap: 8 },
  ledger: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, marginTop: 12 },
  ledgerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  ledgerIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  ledgerMain: { flex: 1, minWidth: 0 },
  ledgerCat: { fontSize: 12, fontWeight: '700' },
  ledgerMemo: { fontSize: 15, fontWeight: '600', paddingVertical: 2, paddingHorizontal: 0, minHeight: 32 },
  ledgerAmountBox: { flexDirection: 'row', alignItems: 'center', width: 112, height: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10 },
  ledgerAmount: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '800', textAlign: 'right', paddingVertical: 0, fontVariant: ['tabular-nums'] },
  ledgerWon: { fontSize: 13, fontWeight: '700', marginLeft: 3 },
  ledgerDelete: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  ledgerTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, paddingVertical: 14 },
  ledgerTotalLabel: { fontSize: 15, fontWeight: '800' },
  ledgerTotalValue: { fontSize: 17, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ledgerAddLabel: { fontSize: 13, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  ledgerChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderStyle: 'dashed' },
  sliderTouch: { height: 48, justifyContent: 'center', paddingHorizontal: 12 },
  sliderTrackArea: { justifyContent: 'center' },
  sliderTrack: { height: 6, borderRadius: 3, width: '100%' },
  sliderThumb: { position: 'absolute', width: 24, height: 24, borderRadius: 12, marginLeft: -12, borderWidth: 3, elevation: 2, shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 3 },
  stepSeg: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 8 },
  stepSegBar: { height: 4, borderRadius: 2 },
  stepSegLabel: { fontSize: 13 },
  skipSave: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, marginTop: 4 },
  skipSaveText: { fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  scoreBoardCard: { borderWidth: 1, borderRadius: 18, shadowOpacity: 0, elevation: 0 },
  teamSelectBtn: { borderRadius: 14 },
  scoreInput: { borderRadius: 14 },
  formInput: { borderRadius: 14, minHeight: 48 },
  formTextarea: { borderRadius: 14 },
  photoAddTile: { borderRadius: 14 },
  photoThumb: { borderRadius: 14 },
  photoPlaceholderBox: { borderRadius: 18 },
  navBtn: { borderRadius: 14, minHeight: 52 },
  nextBtn: { borderRadius: 14, minHeight: 52 },
  submitBtn: { borderRadius: 14, minHeight: 52 },
  spendingChip: { borderRadius: 999, minHeight: 36 },
  toggleBtn: { borderRadius: 999 },
  modalSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  modalHeaderDrag: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D0D5DD' },
  pickerTeamCard: { borderRadius: 14 },
  integratedExpensesContainer: { borderRadius: 18 },
  stepperContainer: { flexDirection: 'column', alignItems: 'stretch', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 0 },
  stepDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepCircle: { width: 34, height: 34, borderRadius: 17, borderWidth: 0, alignItems: 'center', justifyContent: 'center' },
  stepCircleText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  stepCountText: { marginLeft: 'auto', fontSize: 13, fontWeight: '700' },
};

const baseStyles = {
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  stepLine: {
    width: 40,
    height: 3,
  },
  scrollContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  stepWrapper: {
    flex: 1,
  },
  stepTitleText: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 6,
  },
  stepDescText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '500',
    marginBottom: 20,
  },
  scoreBoardCard: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  teamCol: {
    flex: 1,
    alignItems: 'center',
  },
  teamSelectBtn: {
    width: '90%',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    height: 48,
  },
  selectPlaceholder: {
    fontSize: 12,
    fontWeight: '800',
  },
  selectedTeamInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedTeamName: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  scoreInput: {
    width: 60,
    height: 48,
    borderWidth: 1.5,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '900',
  },
  vsSeparator: {
    fontSize: 24,
    fontWeight: '900',
    color: '#EE3224',
    marginHorizontal: 12,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  formInput: {
    height: 48,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 13.5,
    fontWeight: '700',
  },
  starsSelectorArea: {
    marginBottom: 20,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  starTouch: {
    padding: 6,
  },
  starIcon: {
    fontSize: 34,
    fontWeight: 'bold',
  },
  starSelected: {
    color: '#FBC02D',
  },
  starUnselected: {
    color: '#CBD5E1',
  },
  photoUploadArea: {
    marginBottom: 20,
  },
  photoThumbRow: {
    gap: 10,
    paddingRight: 4,
  },
  photoThumbContainer: {
    position: 'relative',
    width: 100,
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  photoAddTile: {
    width: 100,
    height: 100,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoClearBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoClearText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: -2,
  },
  photoPlaceholderBox: {
    height: 120,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoPlaceholderText: {
    fontSize: 11,
    fontWeight: '700',
  },
  formTextarea: {
    height: 140,
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    fontSize: 13.5,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 30,
  },
  navBtn: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  nextBtn: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  goodsPickerHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  goodsPickerHeaderBtn: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goodsPickerHeaderTitle: {
    fontSize: 15,
    fontWeight: '900',
  },
  goodsGridItem: {
    width: '30%',
    alignItems: 'center',
  },
  goodsGridImageWrap: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 12,
    borderWidth: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  goodsGridImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  goodsImagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  goodsCheckOverlay: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedGoodsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: 'rgba(238, 50, 36, 0.08)',
  },
  selectedGoodsChipImage: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  submitBtn: {
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    ...webContentWidth,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    paddingBottom: 35,
  },
  modalHeaderDrag: {
    width: 40,
    height: 4,
    backgroundColor: '#C6C8CA',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    alignSelf: 'center',
    marginBottom: 15,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 8,
    padding: 3,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  toggleBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pickerLeagueSection: {
    marginBottom: 15,
  },
  pickerLeagueTitle: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 8,
    paddingLeft: 2,
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerTeamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 6,
  },
  pickerTeamText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  modalCloseBtn: {
    height: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  expenseToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 12,
    marginBottom: 12,
  },
  spendingChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 12,
  },
  spendingChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  spendingChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  integratedExpensesContainer: {
    marginTop: 12,
    gap: 12,
  },
  integratedExpenseRow: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  integratedExpenseRowLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
  },
  integratedExpenseDeleteBtn: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabelText: {
    fontSize: 13,
    fontWeight: '900',
    marginBottom: 2,
  },
  integratedInput: {
    height: 40,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    fontSize: 12,
    fontWeight: '700',
  },
  noExpensesNotice: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noExpensesNoticeText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 18,
  },
  pickerDayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
};

const styles = StyleSheet.create(restyle(baseStyles, redesign));
