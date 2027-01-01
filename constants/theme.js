// Design tokens for redesign v2 (see "리디자인 v2 · 캘린더/UI" on the design canvas).
// Colors live in constants/Colors.js; these are shapes, sizes and status colors.

export const Radius = {
  sm: 10,
  md: 14,
  lg: 18,
  card: 18,
  calendar: 20,
  xl: 20,
  sheet: 24,
  pill: 999,
};

// Accent used by the shared motion components (rings, badges, tiles).
// v2 maps it to the gold of the palette instead of the old orange.
export const Accent = {
  orange: '#F5B301',
  orangeSoft: '#FFF8E1',
  orangeInk: '#7A5A00',
};

// Motion presets (see "모션 가이드" on the design canvas).
export const Motion = {
  press: { scale: 0.96 },
  spring: { damping: 15, stiffness: 300, mass: 1 },
  softSpring: { damping: 18, stiffness: 160, mass: 1 },
  stagger: 70,
  maxStaggerItems: 6,
};

export const Gold = '#F5B301';

// Dim and shadows of everything that pops up over a screen.
export const Popup = {
  dim: 'rgba(0, 14, 36, 0.56)',
  card: '0 24px 48px -12px rgba(0, 14, 36, 0.45), 0 4px 12px rgba(0, 14, 36, 0.16)',
  sheet: '0 -12px 40px rgba(0, 14, 36, 0.28)',
};

// 승/무/패 badges on list rows and feed cards.
export const OutcomeColors = { 승: '#10B981', 무: '#64748B', 패: '#EE3224', 관전: '#475467' };

// Status chips (기록 완료 / 기록 전). Dark mode uses translucent fills.
export function statusColors(isDark) {
  return isDark
    ? {
        done: { bg: 'rgba(18, 183, 106, 0.16)', fg: '#6CE9A6' },
        todo: { bg: 'rgba(240, 68, 56, 0.16)', fg: '#FDA29B' },
      }
    : {
        done: { bg: '#ECFDF3', fg: '#067647' },
        todo: { bg: '#FEF3F2', fg: '#B42318' },
      };
}
