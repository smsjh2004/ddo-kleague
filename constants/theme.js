// Design tokens for redesign v2 (see "리디자인 v2 · 캘린더/UI" on the design canvas).
// Colors live in constants/Colors.js; these are shapes, sizes and status colors.

export const Radius = {
  sm: 10,
  md: 14,
  card: 18,
  calendar: 20,
  sheet: 24,
  pill: 999,
};

export const Space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 };

export const Gold = '#F5B301';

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
