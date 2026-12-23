export function formatWon(num) {
  return new Intl.NumberFormat('ko-KR').format(num) + '원';
}
