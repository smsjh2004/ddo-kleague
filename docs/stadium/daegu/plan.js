// Every seat of 대구iM뱅크PARK by its real row and number, read from the seat charts of
// https://myseatcheck.com/대구-dgb대구은행파크/ in December 2026. 'width: rows', front row first, as
// seen toward the pitch: '6*8+18' is six rows whose 18 seats begin at the ninth cell from the
// left. Numbers grow from left to right, one by one, also over a gap: '0+7,23+7' holds 1 to 14.
const TEXT = {
  // Lower stands.
  'S1': '23: 10*0+23',
  'S2 S4': '26: 10*0+26',
  'S3': '30: 2*0+7,23+7 7*0+30',
  'S5': '17: 10*0+17',
  'N1': '19: 10*0+19',
  'N2 N4': '28: 10*0+28',
  'N3': '34: 10*0+16,18+16',
  'N5': '24: 10*0+24',
  'W1 W2 W3 W4 W5 W6': '25: 10*0+25',
  'E2 E8': '12: 8*0+12',
  'E3 E4 E5 E6 E7': '32: 8*0+32',
  // Upper stands.
  'S1U': '24: 7*0+20 8*0+24',
  'S2U S4U N2U N4U': '28: 7*4+19 8*0+28',
  'S3U N3U': '34: 7*4+25 8*0+34',
  'S5U': '30: 2*4+16 4+17 4+18 2*4+19 4+20 0+25 2*0+26 0+27 0+28 2*0+29 0+30',
  'N1U': '30: 2*9+21 8+22 7+23 2*6+24 2*5+25 2*4+26 3+27 2+28 2*1+29 0+30',
  'N5U': '25: 8*4+20 7*0+24 2*0+25',
  'E2U': '27: 9+10 8+11 2*7+12 6+13 5+14 4+23 2*3+24 2+25 1+26 2*0+27',
  'E3U E4U E5U E6U E7U': '34: 6*8+18 7*0+34',
  'E8U': '27: 2*7+11 7+12 2*7+13 7+14 0+23 2*0+24 0+25 0+26 2*0+27',
  // The corner with the large screen, which stands on its back rows.
  'E1': '58.5: 9+14,38.4+11 8+15,38.4+12 2*7+16,38.4+13 6+17,38.4+14 5+20,36.4+17 4+27,32.4+22 3+28,32.4+23 3+4,54.5+1 2+5,54.5+1 2+5,54.5+2 1+6,54.5+3 0+7,54.5+4',
};
const rowsOf = (text) => text.split(' ').flatMap((part) => {
  const [, times = 1, spans] = part.match(/^(?:(\d+)\*)?(.+)$/);
  return Array.from({ length: Number(times) }, () => {
    let no = 1;
    return spans.split(',').map((s) => { const [from, count] = s.split('+').map(Number); no += count; return { from, count, first: no - count }; });
  });
});
export const PLAN = Object.fromEntries(Object.entries(TEXT).flatMap(([keys, text]) => {
  const [cells, rows] = text.split(': ');
  const one = { cells: Number(cells), rows: rowsOf(rows) };
  return keys.split(' ').map((key) => [key, one]);
}));

// Tables, one row after the other: 'cell+seats'.
const tables = (text) => text.split(' ').map((row) => row.split(',').map((t) => t.split('+').map(Number)));
export const PREMIUM = {
  left: tables('0+4,4.9+4,9.8+4,14.7+4,19.6+2 0+4,4.9+4,9.8+4,14.7+4,19.6+2 0+4,4.9+4,9.8+4,14.7+4,19.6+2 0+4,4.9+2 0+4,4.9+2 0+4,4.9+2'),
  right: tables('0+2,2.9+4,7.8+4,12.7+4,17.6+4 0+2,2.9+4,7.8+4,12.7+4,17.6+4 0+2,2.9+4,7.8+4,12.7+4,17.6+4 14.7+2,17.6+4 14.7+2,17.6+4 14.7+2,17.6+4'),
};
// The corner of tables: its front row are plain seats, 1 to 11 and 12 to 25.
export const FRONT9 = [[5, 11], [30, 14]];
export const FAN = tables('7+2,10+2,13+2,31+2,34+2,37+2,40+2 4+2,7+2,10+2,13+2,31+2,34+2,37+2,40+4 3+2,6+4,11+4,31+4,36+4,41+4 3+4,8+4,13+4,18+4,24+4,29+4,34+4,39+4,44+2 0+2,3+4,8+4,13+4,18+4,24+4,29+4,34+4,39+4,44+4 0+2,3+4,8+4,13+4,18+4,24+4,29+4,34+4,39+4,44+4');
// Tables for two on the walkway behind the last row: the first number and the cells.
export const SKY = {
  S1U: [1, 1, 5, 9, 13, 17, 21], S2U: [13, 1, 5, 9, 13, 17, 21, 25], S3U: [27, 1, 5, 9, 19, 23, 27, 31], S4U: [41, 1, 5, 9, 13, 17, 21, 25], S5U: [55, 1, 5, 9, 13, 17, 21, 25],
  N1U: [1, 3, 7, 11, 15, 19, 23, 27], N2U: [15, 1, 5, 9, 13, 17, 21, 25], N3U: [29, 1, 5, 9, 13, 23, 27, 31], N4U: [43, 1, 5, 9, 13, 17, 21, 25],
  E2U: [1, 3, 7, 11, 15, 24], E3U: [11, 1, 10, 14, 18, 22, 31], E4U: [23, 1, 10, 14, 18, 22, 31], E5U: [35, 1, 10, 14, 18, 22, 31], E6U: [47, 1, 10, 14, 18, 22, 31], E7U: [59, 1, 10, 14, 18, 22, 31], E8U: [71, 1, 12, 16, 20, 24],
  E9: [81, 0, 4, 8, 12, 30, 34, 38, 42, 46],
};
