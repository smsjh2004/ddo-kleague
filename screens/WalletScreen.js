import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Animated,
  PanResponder,
} from 'react-native';
import { newId } from '../utils/ids';
import Modal from '../components/ui/AppModal';
import BottomInset from '../components/BottomInset';
import DatePickerSheet from '../components/DatePickerSheet';
import KeyboardSpace from '../components/KeyboardSpace';
import { Colors } from '../constants/Colors';
import { SEASONS, seasonOf, seasonsIn } from '../constants/TeamData';
import { webContentWidth } from '../constants/sharedStyles';
import { getTodayString } from '../utils/date';
import { MAX_MEMO, amountInput, expenseFromForm } from '../utils/expense';
import { formatWon } from '../utils/format';
import RollingNumber from '../components/ui/RollingNumber';
import SpendChart from '../components/ui/SpendChart';
import useSwipeDismissModal from '../hooks/useSwipeDismissModal';
import { showAlert } from '../utils/appAlert';
import Ionicons from '@expo/vector-icons/Ionicons';


const getCategories = (isDark) => ({
  ticket: { label: '티켓', color: '#FFA07A' },
  food: { label: '식음료', color: '#EE3224' },
  transport: { label: '교통', color: '#64748B' },
  goods: { label: '굿즈', color: '#FBC02D' },
  etc: { label: '기타', color: '#94A3B8' },
});

export default function WalletScreen({
  theme = 'light',
  expenses = [],
  logs = [],
  isAdFree = false,
  onSaveExpense,
  onDeleteExpense,
}) {
  const [activeSubTab, setActiveSubTab] = useState('summary'); // summary, history
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth() + 1); // 1-12
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  // Browse back to the first supported season, or further if there is older spending.
  const minYear = Math.min(...SEASONS, ...seasonsIn(expenses));
  
  // Register / Edit Overlay States
  const [formVisible, setFormVisible] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);

  const [formMatchId, setFormMatchId] = useState('');
  const [formCategory, setFormCategory] = useState('ticket');
  const [formAmount, setFormAmount] = useState('');
  const [formMemo, setFormMemo] = useState('');
  const [formDate, setFormDate] = useState('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  // A linked match decides the date, so the date field shows only without one.
  const formLog = logs.find((l) => l.id === formMatchId);

  // Dropdown match list state
  const [matchDropdownVisible, setMatchDropdownVisible] = useState(false);

  const activeColors = Colors[theme];
  const CATEGORIES = getCategories(theme === 'dark');

  const { translateY: expenseTranslateY, panResponder: expensePanResponder } =
    useSwipeDismissModal(() => setFormVisible(false));

  // Month navigation
  const isAtMinMonth = currentYear === minYear && currentMonth === 1;

  const handlePrevMonth = () => {
    if (isAtMinMonth) return;
    if (currentMonth === 1) {
      setCurrentMonth(12);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 12) {
      setCurrentMonth(1);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  // Calculations for Summary
  const totalSpent = expenses.reduce((sum, item) => sum + parseInt(item.amount || 0), 0);
  const recordedMatchesCount = logs.length;
  const avgSpentPerMatch = recordedMatchesCount > 0 ? Math.round(totalSpent / recordedMatchesCount) : 0;

  // Category sums
  const catSums = { ticket: 0, food: 0, transport: 0, goods: 0, etc: 0 };
  expenses.forEach((item) => {
    if (catSums[item.category] !== undefined) {
      catSums[item.category] += parseInt(item.amount || 0);
    }
  });

  // Spend per month for the year on screen; months to come stay off the line.
  const today = new Date();
  const begunMonths = Math.max(0, Math.min(12, (today.getFullYear() - currentYear) * 12 + today.getMonth() + 1));
  const monthlyAmounts = Array(12).fill(0);
  expenses.forEach((item) => {
    if (seasonOf(item.date) !== currentYear) return;
    const m = parseInt(item.date.split('-')[1]);
    if (m >= 1 && m <= 12) monthlyAmounts[m - 1] += parseInt(item.amount || 0);
  });

  // Month-specific list filtering
  const visibleExpenses = expenses.filter((item) => {
    if (!item.date) return false;
    const [y, m] = item.date.split('-');
    return parseInt(y) === currentYear && parseInt(m) === currentMonth;
  });

  const monthlySpentTotal = visibleExpenses.reduce((sum, item) => sum + parseInt(item.amount || 0), 0);

  // Design "지출 지갑": category split and per-match totals for the selected month.
  const isThisMonth = currentYear === new Date().getFullYear() && currentMonth === new Date().getMonth() + 1;
  const monthCatSums = { ticket: 0, food: 0, transport: 0, goods: 0, etc: 0 };
  visibleExpenses.forEach((item) => {
    if (monthCatSums[item.category] !== undefined) monthCatSums[item.category] += parseInt(item.amount || 0);
  });
  const matchGroups = Object.values(visibleExpenses.reduce((acc, item) => {
    const key = item.matchId || `none-${item.id}`;
    if (!acc[key]) {
      const log = logs.find((l) => l.id === item.matchId);
      acc[key] = {
        key,
        title: log ? `${log.homeTeam} vs ${log.awayTeam}` : (item.matchTitle || '경기 미지정'),
        date: (log && log.date) || item.date || '',
        categories: new Set(),
        total: 0,
      };
    }
    acc[key].categories.add(item.category);
    acc[key].total += parseInt(item.amount || 0);
    return acc;
  }, {})).sort((a, b) => (a.date < b.date ? 1 : -1));
  const CATEGORY_ICONS = {
    ticket: 'ticket-outline',
    food: 'fast-food-outline',
    transport: 'bus-outline',
    goods: 'shirt-outline',
    etc: 'ellipsis-horizontal',
  };
  const titleForExpense = (item) => {
    const log = logs.find((l) => l.id === item.matchId);
    return log ? `${log.homeTeam} vs ${log.awayTeam}` : (item.matchTitle || '경기 미지정');
  };
  const GROUP_TINTS = [
    { bg: '#FFE8DB', fg: '#A8400C' },
    { bg: '#E3F7EE', fg: '#11663F' },
    { bg: '#E8EDF6', fg: '#0B1F45' },
  ];

  // Form Management
  const openRegisterForm = (expense = null) => {
    if (expense) {
      setEditingExpense(expense);
      setFormMatchId(expense.matchId || '');
      setFormCategory(expense.category || 'ticket');
      setFormAmount(expense.amount.toString());
      setFormMemo(expense.memo || '');
      setFormDate(expense.date || getTodayString());
    } else {
      setEditingExpense(null);
      setFormMatchId('');
      setFormCategory('ticket');
      setFormAmount('');
      setFormMemo('');
      // From another month, start on a day of that month so the entry shows up there.
      setFormDate(isThisMonth ? getTodayString() : `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`);
    }
    setFormVisible(true);
  };

  const handleFormSave = () => {
    if (!formAmount.trim() || isNaN(formAmount)) {
      showAlert('알림', '지출 금액을 숫자로 입력해 주세요.');
      return;
    }
    onSaveExpense(expenseFromForm({
      editing: editingExpense,
      log: formLog,
      matchId: formMatchId,
      date: formDate,
      category: formCategory,
      amount: formAmount,
      memo: formMemo,
      newId: newId(),
    }));
    setFormVisible(false);
  };

  // Digits only - keyboardType="numeric" only changes the on-screen keyboard, doesn't block paste/physical input
  const handleAmountChange = (text) => {
    setFormAmount(amountInput(text, formAmount, showAlert));
  };

  // Swipe-to-reveal edit/delete on each history card, replacing the old "..." bottom sheet.
  // One Animated.Value + PanResponder per row, cached by id so they survive re-renders.
  const SWIPE_ACTION_WIDTH = 144;
  const swipeAnims = React.useRef({}).current;
  const swipeResponders = React.useRef({}).current;
  const openSwipeIdRef = React.useRef(null);

  const getSwipeAnim = (id) => {
    if (!swipeAnims[id]) swipeAnims[id] = new Animated.Value(0);
    return swipeAnims[id];
  };

  const closeSwipeRow = (id) => {
    Animated.spring(getSwipeAnim(id), { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
    if (openSwipeIdRef.current === id) openSwipeIdRef.current = null;
  };

  const openSwipeRow = (id) => {
    if (openSwipeIdRef.current && openSwipeIdRef.current !== id) {
      closeSwipeRow(openSwipeIdRef.current);
    }
    Animated.spring(getSwipeAnim(id), { toValue: -SWIPE_ACTION_WIDTH, useNativeDriver: true, bounciness: 0 }).start();
    openSwipeIdRef.current = id;
  };

  const getSwipeResponder = (id) => {
    if (!swipeResponders[id]) {
      let startValue = 0;
      swipeResponders[id] = PanResponder.create({
        onMoveShouldSetPanResponder: (evt, gestureState) =>
          Math.abs(gestureState.dx) > 8 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy) * 1.5,
        onPanResponderGrant: () => {
          getSwipeAnim(id).stopAnimation((value) => { startValue = value; });
        },
        onPanResponderMove: (evt, gestureState) => {
          const next = Math.min(0, Math.max(-SWIPE_ACTION_WIDTH, startValue + gestureState.dx));
          getSwipeAnim(id).setValue(next);
        },
        onPanResponderRelease: (evt, gestureState) => {
          const shouldOpen = gestureState.dx < -SWIPE_ACTION_WIDTH / 2 || gestureState.vx < -0.5;
          if (shouldOpen) openSwipeRow(id); else closeSwipeRow(id);
        },
      });
    }
    return swipeResponders[id];
  };

  const handleSwipeDelete = (item) => {
    closeSwipeRow(item.id);
    showAlert('지출 내역 삭제', '이 지출 내역을 삭제할까요? 삭제하면 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: () => onDeleteExpense(item.id) },
    ]);
  };

  // One-time peek animation on the first card so users discover the swipe action exists.
  const swipeHintShownRef = React.useRef(false);
  useEffect(() => {
    if (!swipeHintShownRef.current && activeSubTab === 'history' && visibleExpenses.length > 0) {
      swipeHintShownRef.current = true;
      const firstId = visibleExpenses[0].id;
      const timer = setTimeout(() => {
        Animated.sequence([
          Animated.timing(getSwipeAnim(firstId), { toValue: -48, duration: 220, useNativeDriver: true }),
          Animated.timing(getSwipeAnim(firstId), { toValue: 0, duration: 220, delay: 450, useNativeDriver: true }),
        ]).start();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [activeSubTab, visibleExpenses.length]);

  const monthName = isThisMonth ? '이번 달' : `${currentMonth}월`;
  const monthEmpty = monthlySpentTotal === 0 && totalSpent > 0;

  return (
    <View style={{ flex: 1, backgroundColor: activeColors.bgBody }}>
      
      {/* Sub Tabs Toggle Bar */}
      <View style={[styles.subTabsContainer, { backgroundColor: activeColors.bgApp, borderBottomColor: activeColors.borderColor }]}>
        <TouchableOpacity
          style={[styles.subTab, activeSubTab === 'summary' && [styles.subTabActive, { borderColor: activeColors.brandNavy }]]}
          onPress={() => setActiveSubTab('summary')}
        >
          <Text style={[styles.subTabText, { color: activeSubTab === 'summary' ? activeColors.brandNavy : activeColors.textMuted }]}>
            요약
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.subTab, activeSubTab === 'history' && [styles.subTabActive, { borderColor: activeColors.brandNavy }]]}
          onPress={() => setActiveSubTab('history')}
        >
          <Text style={[styles.subTabText, { color: activeSubTab === 'history' ? activeColors.brandNavy : activeColors.textMuted }]}>
            내역
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContainer}>

        {/* SUB TAB 1: SUMMARY */}
        {activeSubTab === 'summary' && (
          <View style={styles.tabContent}>
            <View style={styles.walletHeader}>
              <Text style={[styles.walletTitle, { color: theme === 'dark' ? '#F2F4F7' : activeColors.brandNavy }]}>{currentYear}년 {currentMonth}월</Text>
              <View style={[styles.monthPill, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]}>
                <TouchableOpacity hitSlop={10} onPress={handlePrevMonth} disabled={isAtMinMonth} style={styles.monthPillBtn} accessibilityLabel="이전 달">
                  <Ionicons name="chevron-back" size={14} color={isAtMinMonth ? activeColors.borderColor : activeColors.textBody} />
                </TouchableOpacity>
                <View style={[styles.monthPillDivider, { backgroundColor: activeColors.borderColor }]} />
                <TouchableOpacity hitSlop={10} onPress={handleNextMonth} style={styles.monthPillBtn} accessibilityLabel="다음 달">
                  <Ionicons name="chevron-forward" size={14} color={activeColors.textBody} />
                </TouchableOpacity>
              </View>
            </View>

            {/* A month with no spending (the off-season, mostly) leads with the
                running total instead of a lone 0원 and a row of empty categories. */}
            <View style={[styles.balanceCard, { backgroundColor: theme === 'dark' ? '#222833' : activeColors.brandNavy }]}>
              <Text style={styles.balanceLabel}>{monthEmpty ? '지금까지 직관에 쓴 돈' : `${monthName} 직관에 쓴 돈`}</Text>
              <RollingNumber style={styles.balanceAmountText}>{formatWon(monthEmpty ? totalSpent : monthlySpentTotal)}</RollingNumber>
              {!monthEmpty && (<>
              <View style={styles.splitBar} accessibilityLabel="카테고리별 지출 비율">
                {monthlySpentTotal > 0
                  ? Object.keys(CATEGORIES).filter((key) => monthCatSums[key] > 0).map((key) => (
                    <View key={key} style={{ flex: monthCatSums[key], backgroundColor: CATEGORIES[key].color }} />
                  ))
                  : <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.15)' }} />}
              </View>
              <View style={styles.legendGrid}>
                {Object.keys(CATEGORIES).filter((key) => key !== 'etc' || monthCatSums.etc > 0).map((key) => (
                  <View key={key} style={styles.legendItem}>
                    <View style={[styles.splitDot, { backgroundColor: CATEGORIES[key].color }]} />
                    <RollingNumber style={styles.legendText}>{CATEGORIES[key].label} {formatWon(monthCatSums[key])}</RollingNumber>
                  </View>
                ))}
              </View>
              </>)}
              <View style={styles.balanceSubRow}>
                <View style={styles.balanceSubItem}>
                  <Text style={styles.balanceSubLabel}>{monthEmpty ? monthName : '누적 지출'}</Text>
                  <RollingNumber style={styles.balanceSubVal}>{formatWon(monthEmpty ? monthlySpentTotal : totalSpent)}</RollingNumber>
                </View>
                <View style={styles.balanceSubDivider} />
                <View style={styles.balanceSubItem}>
                  <Text style={styles.balanceSubLabel}>경기당 평균</Text>
                  <RollingNumber style={styles.balanceSubVal}>{formatWon(avgSpentPerMatch)}</RollingNumber>
                </View>
              </View>
            </View>

            <View style={styles.sectionRow}>
              <Text style={[styles.sectionTitle, { color: theme === 'dark' ? '#F2F4F7' : activeColors.brandNavy }]}>경기별 지출</Text>
              <TouchableOpacity onPress={() => setActiveSubTab('history')} style={styles.sectionLink}>
                <Text style={[styles.sectionLinkText, { color: activeColors.textMuted }]}>전체 보기</Text>
              </TouchableOpacity>
            </View>

            {matchGroups.length === 0 ? (
              <Text style={[styles.groupEmpty, { color: activeColors.textMuted }]}>{isThisMonth ? '이번 달' : `${currentMonth}월`} 지출이 없어요</Text>
            ) : (
              matchGroups.slice(0, 5).map((g, idx) => {
                const tint = GROUP_TINTS[idx % GROUP_TINTS.length];
                return (
                  <TouchableOpacity
                    key={g.key}
                    onPress={() => setActiveSubTab('history')}
                    activeOpacity={0.8}
                    style={[styles.groupRow, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}
                  >
                    <View style={[styles.groupBadge, { backgroundColor: theme === 'dark' ? activeColors.bgTag : tint.bg }]}>
                      <Text style={[styles.groupBadgeText, { color: theme === 'dark' ? '#F2F4F7' : tint.fg }]}>{g.date ? g.date.substring(8, 10) : '–'}</Text>
                    </View>
                    <View style={styles.groupInfo}>
                      <Text style={[styles.groupTitle, { color: activeColors.textBody }]} numberOfLines={1}>{g.title}</Text>
                      <Text style={[styles.groupCats, { color: activeColors.textMuted }]} numberOfLines={1}>
                        {[...g.categories].map((c) => (CATEGORIES[c] || {}).label || c).join(' · ')}
                      </Text>
                    </View>
                    <RollingNumber style={[styles.groupAmount, { color: activeColors.textBody }]}>{formatWon(g.total)}</RollingNumber>
                  </TouchableOpacity>
                );
              })
            )}

            <TouchableOpacity
              onPress={() => openRegisterForm()}
              style={[styles.addRow, { borderColor: activeColors.textMuted }]}
              accessibilityLabel="지출 추가"
            >
              <Ionicons name="add" size={18} color={activeColors.textBody} />
              <Text style={[styles.addRowText, { color: activeColors.textBody }]}>지출 추가</Text>
            </TouchableOpacity>

            {/* Monthly spend chart */}
            <View style={[styles.card, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
              <Text style={[styles.cardTitle, { color: activeColors.brandNavy }]}>{currentYear}년 월별 지출</Text>
              <SpendChart
                key={`${currentYear}-${currentMonth}`}
                amounts={monthlyAmounts}
                until={Math.max(begunMonths, monthlyAmounts.findLastIndex((n) => n > 0) + 1)}
                initialMonth={currentMonth}
                colors={{
                  line: theme === 'dark' ? activeColors.brandRed : activeColors.brandNavy,
                  grid: activeColors.dividerColor,
                  label: activeColors.textMuted,
                  card: activeColors.bgCard,
                }}
              />
            </View>
          </View>
        )}

        {/* SUB TAB 2: HISTORY */}
        {activeSubTab === 'history' && (
          <View style={styles.tabContent}>
            
            <View style={styles.walletHeader}>
              <Text style={[styles.walletTitle, { color: theme === 'dark' ? '#F2F4F7' : activeColors.brandNavy }]}>{currentYear}년 {currentMonth}월</Text>
              <View style={[styles.monthPill, { borderColor: activeColors.borderColor, backgroundColor: activeColors.bgCard }]}>
                <TouchableOpacity hitSlop={10} onPress={handlePrevMonth} disabled={isAtMinMonth} style={styles.monthPillBtn} accessibilityLabel="이전 달">
                  <Ionicons name="chevron-back" size={14} color={isAtMinMonth ? activeColors.borderColor : activeColors.textBody} />
                </TouchableOpacity>
                <View style={[styles.monthPillDivider, { backgroundColor: activeColors.borderColor }]} />
                <TouchableOpacity hitSlop={10} onPress={handleNextMonth} style={styles.monthPillBtn} accessibilityLabel="다음 달">
                  <Ionicons name="chevron-forward" size={14} color={activeColors.textBody} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.historyTotal, { backgroundColor: theme === 'dark' ? '#222833' : activeColors.brandNavy }]}>
              <View>
                <Text style={styles.balanceLabel}>{isThisMonth ? '이번 달' : `${currentMonth}월`} 지출</Text>
                <RollingNumber style={styles.historyTotalAmount}>{formatWon(monthlySpentTotal)}</RollingNumber>
              </View>
              <View style={styles.historyCount}>
                <RollingNumber style={styles.historyCountText}>{visibleExpenses.length}건</RollingNumber>
              </View>
            </View>

            {/* Thin Expense List */}
            {visibleExpenses.length === 0 ? (
              <Text style={[styles.groupEmpty, { color: activeColors.textMuted }]}>{isThisMonth ? '이번 달' : `${currentMonth}월`} 지출이 없어요</Text>
            ) : (
              visibleExpenses.map((item) => {
                return (
                  <View key={item.id} style={styles.swipeRowContainer}>
                    {/* Edit/delete buttons revealed behind the card when swiped left */}
                    <View style={styles.swipeActionsRow}>
                      <TouchableOpacity
                        style={[styles.swipeActionBtn, { backgroundColor: activeColors.bgTag }]}
                        onPress={() => {
                          closeSwipeRow(item.id);
                          openRegisterForm(item);
                        }}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="create-outline" size={18} color={activeColors.textBody} />
                        <Text style={[styles.swipeActionText, { color: activeColors.textBody }]}>수정</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.swipeActionBtn, { backgroundColor: '#EE3224' }]}
                        onPress={() => handleSwipeDelete(item)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash-outline" size={18} color="#ffffff" />
                        <Text style={[styles.swipeActionText, { color: '#ffffff' }]}>삭제</Text>
                      </TouchableOpacity>
                    </View>

                    <Animated.View
                      {...getSwipeResponder(item.id).panHandlers}
                      style={[
                        styles.thinCard,
                        { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor },
                        { transform: [{ translateX: getSwipeAnim(item.id) }] },
                      ]}
                    >
                      {/* Tapping the card toggles the same swipe-actions reveal as
                          swiping left does - two ways to reach the same 수정/삭제 menu. */}
                      <TouchableOpacity
                        style={styles.thinCardTouchable}
                        activeOpacity={0.8}
                        onPress={() => {
                          if (openSwipeIdRef.current === item.id) {
                            closeSwipeRow(item.id);
                          } else {
                            openSwipeRow(item.id);
                          }
                        }}
                      >
                        <View style={[styles.catBadge, { backgroundColor: `${CATEGORIES[item.category].color}26` }]}>
                          <Ionicons name={CATEGORY_ICONS[item.category] || 'card-outline'} size={20} color={theme === 'dark' ? '#F2F4F7' : activeColors.brandNavy} />
                        </View>
                        <View style={styles.thinLeft}>
                          <Text style={[styles.groupTitle, { color: activeColors.textBody }]} numberOfLines={1}>{titleForExpense(item)}</Text>
                          <Text style={[styles.groupCats, { color: activeColors.textMuted }]} numberOfLines={1}>
                            {item.date ? item.date.substring(5).replace('-', '.') : ''} · {CATEGORIES[item.category].label}{item.memo ? ` · ${item.memo}` : ''}
                          </Text>
                        </View>
                        <RollingNumber style={[styles.groupAmount, { color: activeColors.textBody }]}>{formatWon(item.amount)}</RollingNumber>
                      </TouchableOpacity>
                    </Animated.View>
                  </View>
                );
              })
            )}
          </View>
        )}

      </ScrollView>

      {/* FAB Add Button (available in both tabs) */}
      <TouchableOpacity
        style={[styles.fabBtn, { backgroundColor: activeColors.brandNavy }]}
        onPress={() => openRegisterForm(null)}
        activeOpacity={0.8}
      >
        <Text style={styles.fabBtnText}>+</Text>
      </TouchableOpacity>

      {/* Expense Form Modal (Register / Edit) */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={formVisible}
        onRequestClose={() => setFormVisible(false)}
      >
        <KeyboardSpace padsBottomInset style={styles.modalOverlay}>
          <Animated.View style={[styles.modalSheet, { backgroundColor: activeColors.bgApp, transform: [{ translateY: expenseTranslateY }] }]}>
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 14, paddingBottom: 10, alignItems: 'center', justifyContent: 'center', zIndex: 10 }} {...expensePanResponder.panHandlers}>
              <View style={[styles.modalHeaderDrag, { marginBottom: 0 }]} />
            </View>
            <Text style={[styles.modalTitle, { color: activeColors.brandNavy }]}>
              {editingExpense ? '지출 수정' : '지출 추가'}
            </Text>

            {/* Match Selection Dropdown Mock */}
            <View style={styles.formSection}>
              <Text style={[styles.formLabel, { color: activeColors.textBody }]}>경기</Text>
              {logs.length === 0 ? (
                <View style={styles.noMatchesAlert}>
                  <Text style={{ color: activeColors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    아직 일지가 없어요
                  </Text>
                </View>
              ) : (
                <View style={{ position: 'relative' }}>
                  <TouchableOpacity
                    style={[styles.dropdownBtn, { backgroundColor: activeColors.bgTag }]}
                    onPress={() => setMatchDropdownVisible(!matchDropdownVisible)}
                  >
                    <Text style={{ color: formMatchId ? activeColors.textBody : activeColors.textMuted, fontSize: 12.5, fontWeight: '700' }}>
                      {formMatchId ? (() => {
                        const m = logs.find((l) => l.matchId === formMatchId || l.id === formMatchId);
                        return m ? `${m.date} ${m.homeTeam} vs ${m.awayTeam}` : '선택 안 함';
                      })() : '선택 안 함'}
                    </Text>
                    <Ionicons name={matchDropdownVisible ? 'chevron-up' : 'chevron-down'} size={15} color={activeColors.textBody} />
                  </TouchableOpacity>

                  {/* Dropdown Menu List Overlay */}
                  {matchDropdownVisible && (
                    <View style={[styles.dropdownList, { backgroundColor: activeColors.bgCard, borderColor: activeColors.borderColor }]}>
                      <ScrollView style={{ maxHeight: 150 }} nestedScrollEnabled={true}>
                        <TouchableOpacity
                          style={[styles.dropdownItem, { borderBottomColor: activeColors.borderColor }]}
                          onPress={() => {
                            setFormMatchId('');
                            setMatchDropdownVisible(false);
                          }}
                        >
                          <Text style={[styles.dropdownItemText, { color: activeColors.textMuted }]}>
                            선택 안 함
                          </Text>
                        </TouchableOpacity>
                        {logs.map((m) => (
                          <TouchableOpacity
                            key={m.matchId || m.id}
                            style={[styles.dropdownItem, { borderBottomColor: activeColors.borderColor }]}
                            onPress={() => {
                              setFormMatchId(m.matchId || m.id);
                              setMatchDropdownVisible(false);
                            }}
                          >
                            <Text style={[styles.dropdownItemText, { color: activeColors.textBody }]}>
                              {m.date} {m.homeTeam} vs {m.awayTeam}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>
              )}
            </View>

            {!formLog && (
              <View style={styles.formSection}>
                <Text style={[styles.formLabel, { color: activeColors.textBody }]}>날짜</Text>
                <TouchableOpacity
                  style={[styles.dropdownBtn, { backgroundColor: activeColors.bgTag }]}
                  onPress={() => setDatePickerVisible(true)}
                  accessibilityRole="button"
                  accessibilityLabel={`날짜 ${formDate}`}
                >
                  <Text style={{ color: activeColors.textBody, fontSize: 12.5, fontWeight: '700' }}>{formDate}</Text>
                  <Ionicons name="calendar-outline" size={15} color={activeColors.textBody} />
                </TouchableOpacity>
              </View>
            )}

            {/* Category Option Selector */}
            <View style={styles.formSection}>
              <Text style={[styles.formLabel, { color: activeColors.textBody }]}>항목</Text>
              <View style={styles.chipsRow}>
                {Object.keys(CATEGORIES).map((key) => {
                  const cat = CATEGORIES[key];
                  const isActive = formCategory === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.chipBtn,
                        { backgroundColor: activeColors.bgTag, borderColor: activeColors.borderColor },
                        isActive && { borderColor: cat.color, backgroundColor: cat.color + '15' }
                      ]}
                      onPress={() => setFormCategory(key)}
                    >
                      <Text style={[
                        styles.chipText,
                        { color: activeColors.textBody },
                        isActive && { color: cat.color, fontWeight: '900' }
                      ]}>
                        {cat.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Amount input */}
            <View style={styles.formSection}>
              <Text style={[styles.formLabel, { color: activeColors.textBody }]}>금액</Text>
              <TextInput
                style={[styles.formInput, { backgroundColor: activeColors.bgInput, color: activeColors.textBody, borderColor: activeColors.borderColor }]}
                placeholder="0원"
                placeholderTextColor={activeColors.textMuted}
                keyboardType="numeric"
                value={formAmount}
                onChangeText={handleAmountChange}
              />
            </View>

            {/* Memo input */}
            <View style={styles.formSection}>
              <Text style={[styles.formLabel, { color: activeColors.textBody }]}>메모</Text>
              <TextInput
                style={[styles.formInput, { backgroundColor: activeColors.bgInput, color: activeColors.textBody, borderColor: activeColors.borderColor }]}
                accessibilityLabel="메모"
                value={formMemo}
                onChangeText={setFormMemo}
                maxLength={MAX_MEMO}
              />
            </View>

            {/* Actions */}
            <View style={styles.formActionsRow}>
              {editingExpense ? (
                <>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { backgroundColor: activeColors.bgTag }]}
                    onPress={() => setFormVisible(false)}
                  >
                    <Text style={[styles.cancelBtnText, { color: activeColors.textBody }]}>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: activeColors.brandNavy }]}
                    onPress={handleFormSave}
                  >
                    <Text style={styles.actionBtnText}>저장</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { backgroundColor: activeColors.bgTag }]}
                    onPress={() => setFormVisible(false)}
                  >
                    <Text style={[styles.cancelBtnText, { color: activeColors.textBody }]}>취소</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: activeColors.brandNavy }]}
                    onPress={handleFormSave}
                  >
                    <Text style={styles.actionBtnText}>저장</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            <BottomInset />
          </Animated.View>
        </KeyboardSpace>
        <DatePickerSheet
          theme={theme}
          visible={datePickerVisible}
          value={formDate}
          onPick={setFormDate}
          onClose={() => setDatePickerVisible(false)}
        />
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  subTabsContainer: {
    height: 48,
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  subTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderColor: 'transparent',
  },
  subTabActive: {
    borderBottomWidth: 3,
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '800',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 96,
  },
  tabContent: {
    width: '100%',
  },
  balanceCard: {
    borderRadius: 22,
    padding: 20,
    marginBottom: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  balanceLabel: {
    color: '#C7D2E5',
    fontSize: 13,
    fontWeight: '600',
  },
  balanceAmountText: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
    marginVertical: 8,
    letterSpacing: -1,
    marginTop: 6,
  },
  balanceSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.15)',
    paddingTop: 14,
    marginTop: 16,
  },
  balanceSubItem: {
    flex: 1,
    alignItems: 'center',
  },
  balanceSubLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 9,
    fontWeight: '600',
    marginBottom: 2,
  },
  balanceSubVal: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  balanceSubDivider: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  card: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0,
    shadowRadius: 6,
    elevation: 0,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 15,
  },
  thinCard: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
    shadowOpacity: 0,
    elevation: 0,
  },
  thinCardTouchable: {
    paddingVertical: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  thinLeft: {
    flex: 1,
    gap: 2,
  },
  swipeRowContainer: {
    position: 'relative',
    marginBottom: 10,
  },
  swipeActionsRow: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    right: 2,
    flexDirection: 'row',
    borderRadius: 16,
    overflow: 'hidden',
  },
  swipeActionBtn: {
    width: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  swipeActionText: {
    fontSize: 10,
    fontWeight: '800',
  },
  fabBtn: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
    zIndex: 99,
  },
  fabBtnText: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: 'bold',
    marginTop: -2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    ...webContentWidth,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 35,
  },
  modalHeaderDrag: {
    width: 36,
    height: 4,
    backgroundColor: '#D0D5DD',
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
  formSection: {
    marginBottom: 16,
  },
  formLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 8,
  },
  noMatchesAlert: {
    padding: 10,
    backgroundColor: 'rgba(255, 0, 0, 0.05)',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,0,0,0.2)',
  },
  dropdownBtn: {
    height: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 48,
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  formInput: {
    height: 44,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 13,
    fontWeight: '700',
    minHeight: 48,
  },
  formActionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  saveBtn: {
    flex: 2,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  splitBar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 3, marginTop: 14 },
  splitDot: { width: 8, height: 8, borderRadius: 4 },
  walletHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  walletTitle: { fontSize: 18, fontWeight: '900' },
  monthPill: { flexDirection: 'row', alignItems: 'center', height: 36, borderRadius: 999, borderWidth: 1, paddingHorizontal: 4 },
  monthPillBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  monthPillDivider: { width: 1, height: 16 },
  legendGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, marginTop: 14 },
  legendItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 },
  legendText: { color: '#E4E7EC', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '900' },
  sectionLink: { minHeight: 44, justifyContent: 'center' },
  sectionLinkText: { fontSize: 13, fontWeight: '700' },
  groupEmpty: { fontSize: 13, fontWeight: '600', textAlign: 'center', paddingVertical: 20 },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  groupBadge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  groupBadgeText: { fontSize: 15, fontWeight: '900' },
  groupInfo: { flex: 1, gap: 2 },
  groupTitle: { fontSize: 14, fontWeight: '800' },
  groupCats: { fontSize: 12, fontWeight: '600' },
  groupAmount: { fontSize: 15, fontWeight: '900' },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 52,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginBottom: 18,
  },
  addRowText: { fontSize: 14, fontWeight: '700' },
  historyTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  historyTotalAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: -0.5, marginTop: 4 },
  historyCount: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.14)' },
  historyCountText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  catBadge: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});

