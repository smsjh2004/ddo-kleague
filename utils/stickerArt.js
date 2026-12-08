// 다꾸 stickers in the same doodle style as the characters: thick dark
// outline, flat colours. Each sticker is a square SVG (viewBox 0 0 100 100)
// so the editor can size and rotate them the same way.

const K = '#262626';
const st = (w = 4) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
const esc = (t) => String(t).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const text = (x, y, size, fill, t, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="900" font-family="sans-serif" text-anchor="middle" fill="${fill}" ${extra}>${esc(t)}</text>`;

function luminance(hex) {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}
const inkOn = (bg) => (luminance(bg) > 0.6 ? K : '#FFFFFF');

const star = (cx, cy, r, fill, w = 4) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.48;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<path d="M${pts.join(' L')} Z" fill="${fill}" ${st(w)}/>`;
};

// Fixed stickers. label is shown to screen readers.
export const DECOR = [
  { key: 'heart', label: '하트', svg: () => svg(`<path d="M50 84 C20 64 10 46 18 32 C26 18 44 20 50 34 C56 20 74 18 82 32 C90 46 80 64 50 84 Z" fill="#FF6B81" ${st(5)}/><path d="M28 36 Q30 30 36 29" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`) },
  { key: 'star', label: '별', svg: () => svg(star(50, 52, 38, '#FFD24A', 5)) },
  { key: 'sparkle', label: '반짝', svg: () => svg(`<path d="M50 8 Q55 45 92 50 Q55 55 50 92 Q45 55 8 50 Q45 45 50 8 Z" fill="#FFF2A8" ${st(4)}/><path d="M80 14 Q82 22 90 24 Q82 26 80 34 Q78 26 70 24 Q78 22 80 14 Z" fill="#FFF2A8" ${st(3)}/>`) },
  { key: 'ball', label: '축구공', svg: () => svg(`<circle cx="50" cy="50" r="38" fill="#FFFFFF" ${st(5)}/><path d="M50 36 L63 45 L58 60 L42 60 L37 45 Z" fill="${K}"/><path d="M50 36 L50 14 M63 45 L84 40 M58 60 L70 78 M42 60 L30 78 M37 45 L16 40" ${st(3.5)}/>`) },
  { key: 'trophy', label: '트로피', svg: () => svg(`<path d="M30 16 L70 16 L68 46 Q64 62 50 62 Q36 62 32 46 Z" fill="#FFC93C" ${st(5)}/><path d="M30 22 Q14 22 16 34 Q18 46 32 46 M70 22 Q86 22 84 34 Q82 46 68 46" fill="none" ${st(4)}/><path d="M44 62 L56 62 L58 76 L42 76 Z" fill="#FFC93C" ${st(4)}/><rect x="30" y="76" width="40" height="12" rx="3" fill="#8A5A30" ${st(4)}/><path d="M40 26 L40 40" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>`) },
  { key: 'crown', label: '왕관', svg: () => svg(`<path d="M14 72 L18 30 L36 50 L50 22 L64 50 L82 30 L86 72 Z" fill="#FFD24A" ${st(5)}/><rect x="14" y="72" width="72" height="12" rx="3" fill="#FFB020" ${st(4)}/><circle cx="50" cy="56" r="6" fill="#FF6B81" ${st(3)}/>`) },
  { key: 'ribbon', label: '리본', svg: () => svg(`<path d="M50 50 L18 30 Q10 50 18 70 Z M50 50 L82 30 Q90 50 82 70 Z" fill="#FF9FB2" ${st(5)}/><path d="M44 56 L34 88 L44 82 L50 90 L50 56 Z M56 56 L66 88 L56 82 L50 90 L50 56 Z" fill="#FF9FB2" ${st(4)}/><circle cx="50" cy="50" r="9" fill="#FF7A96" ${st(4)}/>`) },
  { key: 'flower', label: '꽃', svg: () => svg(`${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="50" cy="28" rx="14" ry="20" transform="rotate(${a} 50 50)" fill="#FFC2D1" ${st(4)}/>`).join('')}<circle cx="50" cy="50" r="12" fill="#FFD24A" ${st(4)}/>`) },
  { key: 'clover', label: '네잎클로버', svg: () => svg(`${[45, 135, 225, 315].map((a) => `<path d="M50 50 C40 38 38 22 50 20 C62 22 60 38 50 50 Z" transform="rotate(${a} 50 50)" fill="#7CC48F" ${st(4)}/>`).join('')}<path d="M50 50 Q56 70 52 88" fill="none" ${st(4)}/>`) },
  { key: 'rain', label: '비구름', svg: () => svg(`<path d="M20 58 Q14 40 32 38 Q36 20 56 24 Q76 20 78 40 Q92 42 86 58 Z" fill="#C9D3DF" ${st(5)}/>${[[34, 68], [52, 72], [70, 68]].map(([x, y]) => `<path d="M${x} ${y} l-4 12" stroke="#59A8E8" stroke-width="5" stroke-linecap="round"/>`).join('')}`) },
  { key: 'sun', label: '해', svg: () => svg(`${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M50 10 L50 20" transform="rotate(${a} 50 50)" ${st(5)}/>`).join('')}<circle cx="50" cy="50" r="22" fill="#FFC93C" ${st(5)}/><circle cx="43" cy="48" r="3" fill="${K}"/><circle cx="57" cy="48" r="3" fill="${K}"/><path d="M44 57 Q50 62 56 57" fill="none" ${st(3)}/>`) },
  { key: 'foodHotdog', label: '핫도그', svg: () => svg(`<g transform="rotate(-30 50 50)"><rect x="14" y="38" width="72" height="26" rx="13" fill="#F3C27A" ${st(4.5)}/><rect x="20" y="42" width="60" height="18" rx="9" fill="#E26B4A" ${st(3.5)}/><path d="M26 51 Q32 45 38 51 Q44 57 50 51 Q56 45 62 51 Q68 57 74 51" fill="none" stroke="#FFD24A" stroke-width="3.5" stroke-linecap="round"/></g>`) },
  { key: 'tagWin', label: 'WIN 문구', svg: () => svg(`<rect x="8" y="28" width="84" height="44" rx="22" fill="#FF5A5F" ${st(5)}/>${text(50, 61, 28, '#FFFFFF', 'WIN!')}`) },
  { key: 'tagDone', label: '직관 완료 문구', svg: () => svg(`<rect x="6" y="30" width="88" height="40" rx="8" fill="#FFFFFF" ${st(4.5)}/>${text(50, 57, 17, K, '직관 완료')}<path d="M10 74 L90 74" stroke="#FFD24A" stroke-width="6" stroke-linecap="round"/>`) },
  { key: 'tagToday', label: '오늘도 직관 문구', svg: () => svg(`<path d="M6 36 L94 30 L92 70 L8 66 Z" fill="#FFF2A8" ${st(4)}/>${text(50, 56, 14, K, '오늘도 직관', 'transform="rotate(-3 50 50)"')}`) },
  { key: 'tagBest', label: '최고의 하루 문구', svg: () => svg(`<rect x="6" y="32" width="88" height="36" rx="18" fill="#B9E4FF" ${st(4.5)}/>${text(50, 56, 13, K, '최고의 하루♥')}`) },
  { key: 'tagNext', label: '다음엔 이긴다 문구', svg: () => svg(`<rect x="4" y="32" width="92" height="36" rx="6" fill="#2E3A59" ${st(4.5)}/>${text(50, 56, 12, '#FFFFFF', '다음엔 이긴다!')}`) },
];

// Washi tape in the club colours.
export function tapeSvg(colors) {
  const [a, b = '#FFFFFF'] = colors && colors.length ? colors : ['#7FB3FF', '#FFFFFF'];
  const stripes = [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${4 + i * 14}" y="36" width="7" height="28" fill="${b}" opacity="0.7"/>`).join('');
  return svg(`<g transform="rotate(-8 50 50)" opacity="0.88"><path d="M2 36 L98 36 L95 43 L98 50 L95 57 L98 64 L2 64 L5 57 L2 50 L5 43 Z" fill="${a}"/>${stripes}</g>`);
}

const short = (team) => {
  const words = String(team || '').split(/\s+/).filter((w) => w && !/^FC$/i.test(w));
  return (words[0] || '').replace(/(블루윙즈|아이파크|유나이티드)$/, '').slice(0, 4);
};

// Ticket stub with the score.
export function ticketSvg(log, colors) {
  const [a] = colors && colors.length ? colors : ['#1E4E9C'];
  const h = short(log.homeTeam), w = short(log.awayTeam);
  const score = `${log.homeScore ?? ''} : ${log.awayScore ?? ''}`;
  return svg(`<path d="M4 26 L96 26 L96 42 Q88 50 96 58 L96 74 L4 74 L4 58 Q12 50 4 42 Z" fill="#FFFFFF" ${st(4)}/>` +
    `<rect x="4" y="26" width="16" height="48" fill="${a}"/><path d="M4 26 L96 26 L96 42 Q88 50 96 58 L96 74 L4 74 L4 58 Q12 50 4 42 Z" fill="none" ${st(4)}/>` +
    `<path d="M74 30 L74 70" stroke="${K}" stroke-width="2" stroke-dasharray="3 4"/>` +
    text(47, 46, 9, '#5B6578', `${h} vs ${w}`) + text(47, 66, 17, K, score) + text(86, 52, 7, '#5B6578', 'ADMIT', 'transform="rotate(90 86 50)"'));
}

// Round date stamp, like a passport stamp.
export function dateStampSvg(dateStr, color = '#E5534B') {
  const [y = '', m = '', d = ''] = String(dateStr || '').split('-');
  return svg(`<g transform="rotate(-12 50 50)" opacity="0.9"><circle cx="50" cy="50" r="40" fill="none" stroke="${color}" stroke-width="5"/><circle cx="50" cy="50" r="31" fill="none" stroke="${color}" stroke-width="2.5"/>` +
    text(50, 40, 10, color, '직 관') + text(50, 60, 20, color, `${m}.${d}`) + text(50, 74, 9, color, y) + '</g>');
}

// Masking-tape label with any text (stadium name or a memo).
export const MEMO_COLORS = ['#FFF2A8', '#FFD1DC', '#CDEBFF', '#D7F5D0', '#FFFFFF', '#2E3A59'];
export function memoSvg(t, bg = MEMO_COLORS[0]) {
  const s = String(t || '').slice(0, 20);
  const size = Math.max(7, Math.min(15, Math.floor(86 / Math.max(1, s.length))));
  return svg(`<path d="M2 36 L98 34 L96 41 L98 48 L96 56 L98 64 L3 66 L5 58 L2 51 L5 43 Z" fill="${bg}" ${st(3)}/>` + text(50, 50 + size / 3, size, inkOn(bg), s));
}
