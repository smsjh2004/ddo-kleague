// Every seat of 전주월드컵경기장 by its real row and number, read from the seat charts of
// https://myseatcheck.com/전주월드컵경기장/ in December 2026. A key is a stand and a section.
// 'width/aisles: rows', front row first, as seen toward the pitch: '4*0+11=22,19+11' is four
// rows with 11 seats from the left end, the first of them number 22, and 11 seats from cell 19
// on. Without '=', number 1 is the cell at the right end and numbers grow to the left; '^'
// counts them from left to right. 'r6' are six seats at the right end, 'l6' at the left.
const TEXT = {
  'E1A W1A': '20: r6 2*r7 r8 2*r9 2*r10 r11 2*r12 2*r13 r14 2*r15 r16 2*r17 2*r18 2*r19 r20',
  'E1H W1Q': '20: l6 2*l7 l8 2*l9 2*l10 l11 2*l12 2*l13 l14 2*l15 l16 2*l17 2*l18 2*l19 l20',
  'N1A S1A': '20: r6 r7 2*r8 2*r9 r10 2*r11 2*r12 r13 2*r14 2*r15 2*r16 r17 2*r18 2*r19 r20',
  'N1F S1F': '20: l6 l7 2*l8 2*l9 l10 2*l11 2*l12 l13 2*l14 2*l15 l16 2*l17 2*l18 2*l19 l20',
  'E1B E1C E1D E1E E1F E1G': '27/13: 24*l27',
  'N1B N1C N1D N1E': '25/12: 24*0+25^',
  'S1B S1D S1E': '30: 24*l30',
  'S1C': '29/13: 24*l29',
  'W1B W1P': '21: 24*l21',
  'W1C': '35/15,25: 7*l35',
  'W1D': '19/10: 7*l19',
  'W1M': '21: 7*l21',
  'W1N': '36/21: 7*l36',
  'W1G': '14: 9*l14 r13',
  'W1H': '16: 8*l16 r15',
  'W1J': '13: 11*l13',
  'W1F': '26: 8*l26',
  'W1K': '33/27: 5*0+27^ 3*0+33^',
  'E2A N2A S2A': '14: r6 2*r7 r8 2*r9 2*r10 r11 2*r12 2*r13 r14 2+12 5+9 9+5',
  'E2S': '14: l6 2*l7 l8 2*l9 2*l10 l11 2*l12 2*l13 l14 l12 l9 l5',
  'N2N S2N': '14: l6 2*l7 l8 2*l9 2*l10 l11 2*l12 2*l13 l14 l13 l9 l5',
  'W2A': '14: 2*r9 2*r10 r11 2*r12 2*r13 r14 2+12 5+9 9+5',
  'W2S': '14: 2*l9 2*l10 l11 2*l12 2*l13 l14 l12 l8 l5',
  'E2B N2B S2B': '20: 2*r18 r19 2*r20',
  'E2R N2M S2M': '20: 2*l18 l19 2*l20',
  'E2D E2F E2M E2P N2D N2F N2H N2K S2D S2H S2K': '30: 5*l30',
  'E2H': '30: 2*l29 3*l30',
  'E2K': '30: 2*r29 3*r30',
  'S2F': '29/13: 5*l29',
  'E2C': '30: 4*0+11=22,19+11 14*l30 r29 r25 r21 r16 r11 r6',
  'E2Q': '30: 4*0+11=22,19+11 14*l30 l29 l25 l20 l16 l11 l6',
  'E2E': '30: 4*0+11=22,19+11 21*l30 r27 r21 r13 r6',
  'E2N': '30: 4*0+11=22,19+11 21*l30 l27 l21 l13 l6',
  'E2G': '30: 4*0+11,19+11 25*l30 r29 r18',
  'E2L': '30: 4*0+11,19+11 25*l30 l29 l17',
  'E2J': '30: 4*0+11,19+11 24*l30 0+14,16+14 0+5,25+5 0+4,25+5',
  'N2C S2C': '30: 4*0+11,19+11 14*l30 r29 r24 r20 r14 r8 r2',
  'N2L S2L': '30: 4*0+11,19+11 14*l30 l29 l24 l20 l14 l8 l2',
  'N2E S2E': '27: 4*0+11,19+8 12*l27 8*l23 3+20 12+11',
  'N2J S2J': '27: 5*0+8,16+11 11*l27 8*4+23 4+20 4+11',
  'N2G': '30: 4*0+9,18+12 4*l30 0+10,20+10 0+9,21+9 0+8,23+7',
  'S2G': '35: 4*0+13=33,23+12 4*0+13=33,15+20 0+10=33,20+15 0+9=33,23+12 0+7=33,23+12',
  'W2B': '23: 2*r18 r19 2*r20 2*r21 r22 r23',
  'W2R': '23: 2*l18 l19 2*l20 2*l21 l22 l23',
  'W2D W2P': '23: 9*l23',
  'W2C': '30: 4*0+11=22,19+11 10*l30 r29 r25 r21 r16 r11 r6',
  'W2Q': '30: 4*0+11=22,19+11 10*l30 l29 l25 l21 l16 l11 l6',
  'W2E': '27: 4*0+11=19,19+8 11*l27 3*l22 3*l17 3+14 9+8',
  'W2N': '27: 4*0+8,16+11 11*l27 3*5+22 3*10+17 10+14 10+8',
  'W2G': '31: 4*0+14,22+9 10*l31 16+15',
  'W2J': '33:',
  'W2L': '32: 4*18+14 4*15+17 6*0+14=31,15+17 0+14=31',
};
// Side tables of the corners. 'cell+seats', front row first; tables are numbered from the
// left end of the last row on.
const FANS = {
  left: '7.2+2 7.2+3 7.2+4 7.2+4 7.2+4 4+4,9.2+4 4+4,10.3+4,18.5+3,22.5+3 2+4,11.3+4,18.5+3,22.5+3 2+4,11.3+4,18.5+3,22.5+3 0+4,6.1+4,12.3+4,18.5+3,22.5+3',
  right: '16.3+2 16.3+3 16.3+4 16.3+4 16.3+4 13.2+4,18.4+4 0+3,4.1+3,13.2+4,19.4+4 0+3,4.1+3,11.2+4,20.5+4 0+3,4.1+3,11.2+4,20.5+4 0+3,4.1+3,9.2+4,15.3+4,21.5+4',
};
const span = (text, cells) => {
  const [, side, a, b, no, up] = text.match(/^([lr]?)(?:([\d.]+)\+)?(\d+)(?:=(\d+))?(\^?)$/);
  const count = Number(b);
  const from = side === 'r' ? cells - count : side ? 0 : Number(a);
  return { from, count, first: up ? from + 1 : no ? Number(no) : cells - from, step: up ? 1 : -1 };
};
const rowsOf = (text, cells) => text.split(' ').filter(Boolean).flatMap((part) => {
  const [, times = 1, spans] = part.match(/^(?:(\d+)\*)?(.+)$/);
  return Array.from({ length: Number(times) }, () => spans.split(',').map((s) => span(s, cells)));
});
export const PLAN = Object.fromEntries(Object.entries(TEXT).flatMap(([keys, text]) => {
  const [head, rows] = text.split(':');
  const [cells, cuts = ''] = head.split('/');
  const one = { cells: Number(cells), cuts: cuts.split(',').filter(Boolean).map(Number), rows: rowsOf(rows.trim(), Number(cells)) };
  return keys.split(' ').map((key) => [key, one]);
}));
export const FAN = Object.fromEntries(Object.entries(FANS).map(([key, text]) => [key, rowsOf(text, 26)]));
