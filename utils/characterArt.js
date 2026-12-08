// Doodle-style character drawings as SVG markup (rendered with SvgXml).
// Pure string builders so the same art can be checked in node tests.
// Style: blob body, dot eyes, thick dark outline, one personality prop.

const K = '#262626';
const st = (w = 5) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const dot = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/>`;
const limb = (d, col, w = 13) =>
  `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w + 10}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;

export function luminance(hex) {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16);
  if (Number.isNaN(n)) return 0.5;
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

// Fills a band of the jersey pattern; the caller clips it to the body shape.
export function patternFill({ colors, pattern }, x0, y0, w, h, unit = 12) {
  const [a, b = a, c] = colors;
  let s = `<rect x="${x0 - 20}" y="${y0}" width="${w + 40}" height="${h + 20}" fill="${a}"/>`;
  if (pattern === 'stripes') for (let x = x0 + unit; x < x0 + w + 20; x += unit * 2) s += `<rect x="${x}" y="${y0}" width="${unit}" height="${h + 20}" fill="${b}"/>`;
  if (pattern === 'hoops') {
    for (let y = y0 + unit; y < y0 + h + 20; y += unit * 2) {
      s += `<rect x="${x0 - 20}" y="${y}" width="${w + 40}" height="${unit}" fill="${b}"/>`;
      if (c) s += `<rect x="${x0 - 20}" y="${y + unit}" width="${w + 40}" height="${unit / 3}" fill="${c}"/>`;
    }
  }
  if (pattern === 'half') s += `<rect x="${x0 + w / 2}" y="${y0}" width="${w / 2 + 20}" height="${h + 20}" fill="${b}"/>`;
  if (pattern === 'sash') s += `<path d="M${x0 + w * 0.25} ${y0} L${x0 + w * 0.4} ${y0} L${x0 + w * 0.8} ${y0 + h} L${x0 + w * 0.65} ${y0 + h} Z" fill="${b}"/>`;
  return s;
}

function makeJersey(ids) {
  return (bodyD, jersey, yTop) => {
    const id = ids.next();
    const band = jersey.pattern === 'solid' ? (jersey.colors[1] || jersey.colors[0]) : (jersey.colors[2] || '#FFFFFF');
    return `<clipPath id="${id}"><path d="${bodyD}"/></clipPath>
      <g clip-path="url(#${id})">${patternFill(jersey, 0, yTop, 200, 200 - yTop)}<rect x="0" y="${yTop}" width="200" height="6" fill="${band}"/></g>`;
  };
}

/* ---------- animals ---------- */

const TG = '#F4B45E', TS = '#9A6534';

function tiger(j, mood) {
  const body = 'M62 118 C52 150 58 184 100 184 C142 184 148 150 138 118 Z';
  let s = '';
  if (mood === 'idle') s += `<path d="M174 62 l10 -8 M180 82 l13 0 M174 102 l10 8" ${st(4)}/>`;
  s += limb('M136 168 Q170 172 170 146', TG, 10);
  s += `<path d="${body}" fill="${TG}"/>` + j(body, 140) + `<path d="${body}" fill="none" ${st()}/>`;
  s += `<ellipse cx="84" cy="186" rx="13" ry="7" fill="${TG}" ${st()}/><ellipse cx="116" cy="186" rx="13" ry="7" fill="${TG}" ${st()}/>`;
  s += `<circle cx="64" cy="46" r="14" fill="${TG}" ${st()}/><circle cx="136" cy="46" r="14" fill="${TG}" ${st()}/>`;
  s += `<path d="M38 88 C34 54 62 34 100 34 C138 34 166 54 162 88 C160 118 134 132 100 132 C66 132 40 118 38 88 Z" fill="${TG}" ${st()}/>`;
  s += `<path d="M92 38 L94 52 M100 36 L100 52 M108 38 L106 52 M42 80 L54 82 M44 94 L54 94 M158 80 L146 82 M156 94 L146 94" stroke="${TS}" stroke-width="5" stroke-linecap="round"/>`;
  const nose = `<ellipse cx="100" cy="98" rx="5" ry="3.5" fill="${TS}"/>`;
  const blush = `<path d="M60 102 l6 -6 M66 104 l6 -6 M128 102 l6 -6 M134 104 l6 -6" stroke="#E9786E" stroke-width="3" stroke-linecap="round"/>`;
  if (mood === 'win') s += `<path d="M70 78 L86 86 L70 94 M130 78 L114 86 L130 94" fill="none" ${st(5)}/>` + nose + `<path d="M88 104 Q100 124 112 104 Z" fill="#E5534B" ${st(4)}/>` + blush;
  else if (mood === 'draw') s += `<path d="M72 74 L88 74 M112 74 L128 74" ${st(4.5)}/><path d="M72 88 L88 88 M112 88 L128 88" ${st(5)}/>` + nose + `<path d="M92 109 Q96 106 100 109 Q104 112 108 109" fill="none" ${st(4)}/>`;
  else if (mood === 'lose') s += `<path d="M70 80 L88 72 M130 80 L112 72" ${st(5)}/>` + dot(80, 88) + dot(120, 88) + nose + `<path d="M90 112 Q100 104 110 112" fill="none" ${st(4)}/><path d="M80 96 L80 112 M120 96 L120 112" stroke="#59A8E8" stroke-width="5" stroke-linecap="round"/>`;
  else s += `<path d="M70 72 L88 78 M130 72 L112 78" ${st(5)}/>` + dot(80, 87) + dot(120, 87) + nose + `<path d="M93 108 L107 108" ${st(4)}/>` + blush;
  if (mood === 'idle' || mood === 'win') s += limb('M138 132 Q162 122 166 92', TG, 13) + `<circle cx="167" cy="86" r="11" fill="${TG}" ${st()}/>`;
  else s += limb('M134 134 Q146 146 138 158', TG, 13);
  if (mood === 'win') s += limb('M62 132 Q38 122 34 92', TG, 13) + `<circle cx="33" cy="86" r="11" fill="${TG}" ${st()}/>`;
  else s += limb('M66 134 Q54 146 62 158', TG, 13);
  return s;
}

const BLUSH = (pts) => '<path d="' + pts + '" stroke="#E9786E" stroke-width="3" stroke-linecap="round"/>';
const TEAR = (x, y, len = 14) => '<path d="M' + x + ' ' + y + ' L' + x + ' ' + (y + len) + '" stroke="#59A8E8" stroke-width="5" stroke-linecap="round"/>';

// 쿨한 에이스: the sunglasses tell the mood. Win: they glint and he smirks;
// draw: they slide down; lose: pushed up, and the eyes show a tear.
function eagle(j, mood) {
  const B = '#9C7150', Wf = '#FBF6EE';
  const body = 'M56 110 C40 150 52 188 100 188 C148 188 160 150 144 110 C140 60 124 30 100 30 C76 30 60 60 56 110 Z';
  let s = '<path d="' + body + '" fill="' + B + '"/>' + j(body, 148) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<path d="M66 100 C62 56 80 40 100 40 C120 40 138 56 134 100 C122 112 78 112 66 100 Z" fill="' + Wf + '"/>';
  s += '<path d="M62 64 L52 50 L70 54 Z" fill="' + B + '" ' + st(4) + '/>';
  const glasses = (cy, sc) => '<g transform="translate(100 ' + cy + ') scale(' + sc + ') translate(-100 -72)"><path d="M66 72 L134 72" ' + st(5) + '/><path d="M68 72 Q70 92 86 90 Q96 88 96 72 Z M104 72 Q104 88 114 90 Q130 92 132 72 Z" fill="' + K + '"/></g>';
  if (mood === 'win') {
    s += glasses(72, 1) + '<path d="M74 80 L82 74 M110 80 L118 74" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"/>';
  } else if (mood === 'draw') {
    s += dot(82, 64, 4.5) + dot(118, 64, 4.5) + '<path d="M72 55 L90 55 M110 55 L128 55" ' + st(4) + '/>' + glasses(82, 1);
  } else if (mood === 'lose') {
    s += glasses(50, 0.78) + '<path d="M72 74 L88 70 M128 74 L112 70" ' + st(4) + '/>' + dot(82, 82, 4.5) + dot(118, 82, 4.5) + TEAR(120, 90, 12);
  } else {
    s += glasses(72, 1);
  }
  s += '<path d="M84 96 Q100 88 118 96 Q114 112 100 118 Q102 108 98 104 Q90 104 84 96 Z" fill="#F2A93B" ' + st(4) + '/>';
  if (mood === 'win') s += '<path d="M118 108 Q125 106 128 99" fill="none" ' + st(3.5) + '/>';
  if (mood === 'lose') s += '<path d="M90 120 Q100 116 110 120" fill="none" ' + st(3.5) + '/>';
  s += '<path d="M62 140 Q100 158 138 140 Q140 128 128 130 Q100 140 72 130 Q60 128 62 140 Z" fill="' + B + '" ' + st() + '/>';
  return s;
}

// 느긋한 먹보: win, a happy bite; draw, dozes off; lose, the hotdog falls.
function seal(j, mood) {
  const G = '#C7D0D9';
  const body = 'M24 140 C24 104 56 86 96 88 C140 90 176 112 176 150 C176 176 150 184 100 184 C50 184 24 172 24 140 Z';
  let s = '<path d="' + body + '" fill="' + G + '"/>' + j(body, 150) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<path d="M168 168 Q190 160 194 174 Q184 186 166 180" fill="' + G + '" ' + st() + '/>';
  const nose = '<ellipse cx="87" cy="136" rx="5" ry="3.5" fill="' + K + '"/>';
  if (mood === 'win') {
    s += '<path d="M62 129 Q70 119 78 129 M96 129 Q104 119 112 129" fill="none" ' + st(4.5) + '/>' + nose +
      '<path d="M80 142 Q87 156 94 142 Z" fill="#E5534B" ' + st(3.5) + '/>' + BLUSH('M54 138 l5 -5 M60 140 l5 -5 M112 138 l5 -5 M118 140 l5 -5');
  } else if (mood === 'draw') {
    s += '<path d="M62 127 L78 127 M96 127 L112 127" ' + st(4.5) + '/>' + nose + '<ellipse cx="87" cy="146" rx="3.5" ry="3" fill="' + K + '"/>' +
      '<path d="M136 66 l12 0 l-12 13 l12 0 M156 48 l9 0 l-9 10 l9 0" fill="none" ' + st(3.5) + '/>';
  } else if (mood === 'lose') {
    s += '<path d="M60 120 L76 124 M114 120 L98 124" ' + st(4) + '/>' + dot(70, 130) + dot(104, 130) + nose + TEAR(70, 138, 12) + TEAR(104, 138, 12) +
      '<path d="M80 148 Q84 144 87 148 Q90 152 94 148" fill="none" ' + st(3.5) + '/>';
  } else {
    s += dot(70, 126) + dot(104, 126) + nose + '<path d="M80 143 Q87 148 94 143" fill="none" ' + st(4) + '/>';
  }
  s += '<path d="M56 136 L44 134 M56 142 L44 146 M118 136 L130 134 M118 142 L130 146" ' + st(3) + '/>';
  s += '<circle cx="120" cy="104" r="3" fill="#A5B1BE"/><circle cx="136" cy="110" r="2.5" fill="#A5B1BE"/>';
  const hotdog = '<rect x="34" y="62" width="22" height="46" rx="11" fill="#E9A24E" ' + st(4) + '/><path d="M38 72 Q45 76 52 72 M38 82 Q45 86 52 82 M38 92 Q45 96 52 92" stroke="#E5534B" stroke-width="3" fill="none"/>';
  if (mood === 'lose') {
    // dropped on the ground, flipper empty
    s += '<rect x="2" y="170" width="48" height="22" rx="11" fill="#E9A24E" ' + st(4) + '/><path d="M14 174 Q18 181 14 188 M26 174 Q30 181 26 188 M38 174 Q42 181 38 188" stroke="#E5534B" stroke-width="3" fill="none"/>';
    s += '<ellipse cx="38" cy="132" rx="11" ry="8" transform="rotate(-20 38 132)" fill="' + G + '" ' + st() + '/>';
  } else {
    const tilt = mood === 'win' ? -26 : -14;
    s += '<g transform="rotate(' + tilt + ' 44 120)">' + hotdog + '<path d="M45 108 L40 120" ' + st(4) + '/></g>';
    s += '<ellipse cx="34" cy="124" rx="11" ry="8" transform="rotate(-40 34 124)" fill="' + G + '" ' + st() + '/>';
  }
  return s;
}

// 응원단장: win, shouting with sound lines; draw, out of breath; lose, the
// megaphone droops.
function magpie(j, mood) {
  const Bk = '#2D2D33';
  const body = 'M50 120 C46 70 70 40 104 40 C140 40 158 72 154 120 C152 166 132 186 102 186 C70 186 52 166 50 120 Z';
  let s = '<path d="M140 140 L196 186 L186 194 L130 160 Z" fill="#34405E" ' + st() + '/>';
  s += '<path d="' + body + '" fill="' + Bk + '"/><path d="M70 130 C70 112 86 104 102 104 C120 104 134 112 134 130 C134 160 120 178 102 178 C84 178 70 160 70 130 Z" fill="#fff"/>' + j(body, 158) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<path d="M52 104 C40 130 50 162 70 168 C72 140 68 118 52 104 Z" fill="#34405E" ' + st(4) + '/><path d="M54 114 C50 128 54 140 62 146 C64 134 62 122 54 114 Z" fill="#fff"/>';
  const W = '#FFFFFF';
  if (mood === 'win') {
    s += '<path d="M76 66 L90 74 L76 82 M128 66 L114 74 L128 82" fill="none" stroke="' + W + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
    s += '<path d="M86 86 L118 86 L102 95 Z" fill="#5A5A64" ' + st(4) + '/><path d="M90 104 L114 104 L102 118 Z" fill="#5A5A64" ' + st(4) + '/><path d="M90 95 L114 95 L114 104 L90 104 Z" fill="#E5534B" ' + st(3) + '/>';
  } else if (mood === 'draw') {
    s += '<circle cx="84" cy="74" r="10" fill="' + W + '" ' + st(4) + '/><circle cx="118" cy="74" r="10" fill="' + W + '" ' + st(4) + '/>' + dot(84, 78, 4) + dot(118, 78, 4);
    s += '<path d="M73 72 L95 72 M107 72 L129 72" stroke="' + Bk + '" stroke-width="7"/><path d="M74 72 L94 72 M108 72 L128 72" ' + st(3.5) + '/>';
    s += '<path d="M86 88 L118 88 L102 98 Z" fill="#5A5A64" ' + st(4) + '/><path d="M90 98 L114 98 L102 112 Z" fill="#5A5A64" ' + st(4) + '/>';
  } else if (mood === 'lose') {
    s += '<circle cx="84" cy="74" r="10" fill="' + W + '" ' + st(4) + '/><circle cx="118" cy="74" r="10" fill="' + W + '" ' + st(4) + '/>' + dot(85, 79, 4) + dot(117, 79, 4) + TEAR(124, 86, 12);
    s += '<path d="M74 60 L90 56 M130 60 L114 56" stroke="' + W + '" stroke-width="4" stroke-linecap="round"/>';
    s += '<path d="M86 88 L118 88 L102 98 Z" fill="#5A5A64" ' + st(4) + '/><path d="M90 98 L114 98 L102 112 Z" fill="#5A5A64" ' + st(4) + '/>';
  } else {
    s += '<circle cx="84" cy="74" r="10" fill="' + W + '" ' + st(4) + '/><circle cx="118" cy="74" r="10" fill="' + W + '" ' + st(4) + '/>' + dot(86, 76, 4) + dot(116, 76, 4);
    s += '<path d="M86 88 L118 88 L102 98 Z" fill="#5A5A64" ' + st(4) + '/><path d="M90 98 L114 98 L102 112 Z" fill="#5A5A64" ' + st(4) + '/><path d="M92 96 L112 96 L102 104 Z" fill="#E5534B"/>';
  }
  const horn = '<path d="M130 92 L176 62 L186 104 L134 106 Z" fill="#F6C343" ' + st() + '/><ellipse cx="181" cy="83" rx="7" ry="21" fill="#F6C343" ' + st() + '/>';
  if (mood === 'lose') s += '<g transform="rotate(48 134 108)">' + horn + '</g>';
  else s += horn;
  if (mood === 'win') s += '<path d="M166 56 l4 -12 M190 70 l9 -5 M192 98 l9 4" ' + st(4) + '/>';
  if (mood === 'draw') s += dot(150, 52, 3.5) + dot(162, 46, 3.5) + dot(174, 40, 3.5);
  s += '<ellipse cx="132" cy="112" rx="11" ry="9" fill="' + Bk + '" ' + st() + '/>';
  return s;
}

// 기록왕: the notebook shows the result (check, equals, scribble).
function squirrel(j, mood) {
  const Br = '#C98E5C', Cr = '#F6E2C8';
  const body = 'M56 112 C46 150 56 186 100 186 C144 186 154 150 144 112 C146 66 126 40 100 40 C74 40 54 66 56 112 Z';
  let s = '<path d="M140 176 C196 178 200 104 168 90 C146 82 134 104 150 114 C170 124 170 160 140 166 Z" fill="' + Br + '" ' + st() + '/>';
  s += '<path d="M66 56 L58 28 L82 46 Z" fill="' + Br + '" ' + st(4) + '/><path d="M134 56 L142 28 L118 46 Z" fill="' + Br + '" ' + st(4) + '/>';
  s += '<path d="' + body + '" fill="' + Br + '"/>' + j(body, 146) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<ellipse cx="100" cy="98" rx="22" ry="14" fill="' + Cr + '"/>';
  const nose = '<ellipse cx="100" cy="92" rx="4.5" ry="3" fill="' + K + '"/>';
  if (mood === 'win') {
    s += '<path d="M74 82 Q82 72 90 82 M110 82 Q118 72 126 82" fill="none" ' + st(4.5) + '/>' + nose + '<path d="M92 99 Q100 110 108 99 Z" fill="#E5534B" ' + st(3.5) + '/>' + BLUSH('M66 94 l5 -5 M72 96 l5 -5 M124 94 l5 -5 M130 96 l5 -5');
  } else if (mood === 'draw') {
    s += dot(80, 77) + dot(116, 77) + '<path d="M72 68 L88 68 M112 68 L128 68" ' + st(4) + '/>' + nose + '<path d="M94 102 L106 102" ' + st(3.5) + '/>';
  } else if (mood === 'lose') {
    s += '<path d="M72 72 L88 68 M128 72 L112 68" ' + st(4) + '/>' + dot(82, 81) + dot(118, 81) + nose + TEAR(82, 88, 10) + TEAR(118, 88, 10) + '<path d="M94 104 Q100 99 106 104" fill="none" ' + st(3.5) + '/>';
  } else {
    s += dot(82, 80) + dot(118, 80) + nose + '<path d="M94 100 Q100 104 106 100" fill="none" ' + st(3.5) + '/>';
  }
  s += '<path d="M98 44 L98 60 M104 44 L104 58" stroke="#8A5A30" stroke-width="4" stroke-linecap="round"/>';
  s += '<rect x="70" y="118" width="40" height="46" rx="4" fill="#fff" ' + st(4) + '/>';
  if (mood === 'win') s += '<path d="M78 140 L87 151 L103 128" fill="none" stroke="#E5534B" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  else if (mood === 'draw') s += '<path d="M80 136 L100 136 M80 146 L100 146" stroke="#34405E" stroke-width="4.5" stroke-linecap="round"/>';
  else if (mood === 'lose') s += '<path d="M77 134 l5 8 l5 -8 l5 8 l5 -8 l5 8 M77 150 l5 6 l5 -6 l5 6 l5 -6 l5 6" fill="none" stroke="#9AA3B2" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
  else s += '<path d="M78 132 L102 132 M78 142 L102 142 M78 152 L94 152" stroke="#9AA3B2" stroke-width="3" stroke-linecap="round"/>';
  s += '<g transform="rotate(30 124 128)"><rect x="118" y="104" width="10" height="40" fill="#F6C343" ' + st(3.5) + '/><path d="M118 144 L123 154 L128 144 Z" fill="#F3D9B1" ' + st(3) + '/></g>';
  s += '<ellipse cx="68" cy="146" rx="10" ry="8" fill="' + Br + '" ' + st() + '/><ellipse cx="128" cy="136" rx="10" ry="8" fill="' + Br + '" ' + st() + '/>';
  return s;
}

// 장난꾸러기: win, a cheeky grin; draw, a pout; lose, a huff of smoke. The
// flag droops unless they won or are idle.
function dragon(j, mood) {
  const Gr = '#7CC48F';
  const body = 'M44 120 C40 74 66 42 104 42 C146 42 168 72 164 110 C162 150 150 186 104 186 C60 186 46 160 44 120 Z';
  let s = '<path d="M40 140 L10 120 L20 152 Z" fill="' + Gr + '" ' + st() + '/>';
  s += '<path d="M84 46 L90 26 L100 42 L110 24 L118 46" fill="#5FAE75" ' + st(4) + '/>';
  s += '<path d="' + body + '" fill="' + Gr + '"/>' + j(body, 150) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  const grin = '<path d="M76 108 Q106 124 138 104" fill="none" ' + st(4) + '/><path d="M80 110 l4 7 l4 -5 l4 7 l4 -5 l4 7 l4 -5 l4 7 l4 -5 l4 7 l4 -6" fill="#fff" ' + st(2.5) + '/>';
  const tongue = '<path d="M112 114 Q116 130 126 124 Q128 116 122 112 Z" fill="#F08A97" ' + st(3.5) + '/>';
  if (mood === 'win') {
    s += '<path d="M68 84 Q80 72 92 84 M112 84 Q124 72 136 84" fill="none" ' + st(5) + '/>' + grin + tongue + BLUSH('M64 98 l5 -5 M70 100 l5 -5 M134 98 l5 -5 M140 100 l5 -5');
  } else if (mood === 'draw') {
    s += '<path d="M68 80 L92 80 M112 80 L136 80" ' + st(4.5) + '/>' + dot(80, 87, 4.5) + dot(124, 87, 4.5);
    s += '<circle cx="72" cy="106" r="9" fill="#F7B7BF"/><circle cx="132" cy="106" r="9" fill="#F7B7BF"/><path d="M100 104 q9 4 0 8 q9 4 0 8" fill="none" ' + st(3.5) + '/>';
  } else if (mood === 'lose') {
    s += '<path d="M68 72 L92 80 M136 72 L112 80" ' + st(5) + '/>' + dot(82, 88, 4.5) + dot(122, 88, 4.5);
    s += '<path d="M86 116 Q94 110 102 116 Q110 122 118 116" fill="none" ' + st(4) + '/>';
    s += '<circle cx="56" cy="40" r="9" fill="#CBD2DA" ' + st(3) + '/><circle cx="42" cy="26" r="6.5" fill="#CBD2DA" ' + st(3) + '/><circle cx="148" cy="36" r="7" fill="#CBD2DA" ' + st(3) + '/>';
  } else {
    s += '<path d="M70 82 Q80 76 90 82" fill="none" ' + st(5) + '/><circle cx="124" cy="80" r="11" fill="#fff" ' + st(4) + '/>' + dot(126, 82, 4.5) + grin + tongue;
  }
  s += '<circle cx="92" cy="96" r="2.5" fill="' + K + '"/><circle cx="104" cy="96" r="2.5" fill="' + K + '"/>';
  s += '<path d="M160 160 L170 40" ' + st(5) + '/>';
  if (mood === 'draw' || mood === 'lose') s += '<path d="M170 42 L186 48 L180 80 L166 72 Z" fill="#F6CF3F" ' + st(4) + '/>';
  else s += '<path d="M170 42 L198 54 L166 70 Z" fill="#F6CF3F" ' + st(4) + '/>';
  if (mood === 'win') s += '<path d="M184 72 l8 4 M180 80 l7 6" ' + st(3.5) + '/>';
  s += '<ellipse cx="156" cy="146" rx="11" ry="9" fill="' + Gr + '" ' + st() + '/>';
  return s;
}

// 든든한 골키퍼 (반달곰): white crescent on the chest, keeper gloves. Win:
// both gloves up; draw: scratches the head; lose: gloves hang low, a tear.
// The fur is dark, so the eyes sit in white circles.
const BR = '#4B3F3A', BM = '#D9B48C', GLOVE = '#F6C343';
const glove = (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="13" fill="' + GLOVE + '" ' + st(4.5) + '/><path d="M' + (x - 7) + ' ' + (y - 2) + ' L' + (x + 7) + ' ' + (y - 2) + '" stroke="#E5534B" stroke-width="4" stroke-linecap="round"/>';
const BEAR_HEAD = 'M40 86 C36 54 64 36 100 36 C136 36 164 54 160 86 C158 114 134 128 100 128 C66 128 42 114 40 86 Z';
function bear(j, mood) {
  const body = 'M60 120 C50 152 56 186 100 186 C144 186 150 152 140 120 Z';
  let s = '<path d="' + body + '" fill="' + BR + '"/>' + j(body, 158) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<path d="M64 132 Q100 170 136 132 Q100 154 64 132 Z" fill="#FBF6EE" ' + st(3.5) + '/>';
  s += '<circle cx="62" cy="46" r="14" fill="' + BR + '" ' + st() + '/><circle cx="138" cy="46" r="14" fill="' + BR + '" ' + st() + '/>';
  s += '<circle cx="62" cy="46" r="6" fill="' + BM + '"/><circle cx="138" cy="46" r="6" fill="' + BM + '"/>';
  s += '<path d="' + BEAR_HEAD + '" fill="' + BR + '" ' + st() + '/>';
  s += '<ellipse cx="100" cy="102" rx="24" ry="17" fill="' + BM + '" ' + st(4) + '/>';
  const W = '#FFFFFF';
  const eyes = (dy = 0) => '<circle cx="78" cy="78" r="9" fill="' + W + '" ' + st(3.5) + '/><circle cx="122" cy="78" r="9" fill="' + W + '" ' + st(3.5) + '/>' + dot(79, 79 + dy, 4.5) + dot(121, 79 + dy, 4.5);
  const nose = '<ellipse cx="100" cy="94" rx="7" ry="5" fill="' + K + '"/>';
  if (mood === 'win') {
    s += '<path d="M70 82 Q78 70 86 82 M114 82 Q122 70 130 82" fill="none" stroke="' + W + '" stroke-width="5" stroke-linecap="round"/>' + nose + '<path d="M90 104 Q100 118 110 104 Z" fill="#E5534B" ' + st(3.5) + '/>';
  } else if (mood === 'draw') {
    s += eyes() + '<path d="M68 76 L88 76 M112 76 L132 76" stroke="' + BR + '" stroke-width="8"/><path d="M69 75 L87 75 M113 75 L131 75" ' + st(3.5) + '/>' + nose + '<path d="M93 108 L107 108" ' + st(3.5) + '/>';
  } else if (mood === 'lose') {
    s += eyes(3) + '<path d="M68 64 L86 60 M132 64 L114 60" stroke="' + W + '" stroke-width="4" stroke-linecap="round"/>' + TEAR(126, 88, 12) + nose + '<path d="M92 111 Q100 104 108 111" fill="none" ' + st(3.5) + '/>';
  } else {
    s += eyes() + nose + '<path d="M93 106 Q100 111 107 106" fill="none" ' + st(3.5) + '/>';
  }
  if (mood === 'win') {
    s += limb('M64 132 Q40 122 36 96', BR, 13) + glove(34, 86) + limb('M136 132 Q160 122 164 96', BR, 13) + glove(166, 86);
  } else if (mood === 'draw') {
    s += limb('M66 134 Q54 144 58 152', BR, 13) + glove(58, 154) + limb('M138 128 Q170 110 156 66', BR, 13) + glove(152, 58);
  } else if (mood === 'lose') {
    s += limb('M66 134 Q58 152 64 162', BR, 13) + glove(64, 166) + limb('M134 134 Q142 152 136 162', BR, 13) + glove(136, 166);
  } else {
    s += limb('M66 134 Q54 144 58 152', BR, 13) + glove(58, 154) + limb('M134 134 Q146 144 142 152', BR, 13) + glove(142, 154);
  }
  return s;
}

// 수줍은 막내 (고슴도치): always a little pink, hugging an apple. Win: the
// apple goes up; draw: a nervous nibble; lose: hides its eyes, the apple rolls.
const HG_SPIKE = '#7A5C48', HG_FACE = '#F3DDBF';
const HG_BODY = 'M56 112 C46 150 56 186 100 186 C144 186 154 150 144 112 C146 66 126 40 100 40 C74 40 54 66 56 112 Z';
const HG_SPIKES = (() => {
  const pts = [];
  for (let i = 0; i <= 16; i += 1) {
    const a = ((150 + i * 15) * Math.PI) / 180;
    const [rx, ry] = i % 2 ? [62, 84] : [44, 64];
    pts.push((100 + rx * Math.cos(a)).toFixed(1) + ' ' + (118 + ry * Math.sin(a)).toFixed(1));
  }
  return 'M' + pts.join(' L') + ' Z';
})();
const apple = (x, y, r = 15) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#E5534B" ' + st(4) + '/><path d="M' + x + ' ' + (y - r) + ' L' + (x + 2) + ' ' + (y - r - 7) + '" ' + st(3.5) + '/><path d="M' + (x + 3) + ' ' + (y - r - 4) + ' Q' + (x + 12) + ' ' + (y - r - 10) + ' ' + (x + 14) + ' ' + (y - r - 2) + ' Q' + (x + 6) + ' ' + (y - r) + ' ' + (x + 3) + ' ' + (y - r - 4) + ' Z" fill="#7CC48F" ' + st(2.5) + '/><path d="M' + (x - r * 0.5) + ' ' + (y - r * 0.35) + ' q2 -4 6 -5" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>';
function hedgehog(j, mood) {
  let s = '<path d="' + HG_SPIKES + '" fill="' + HG_SPIKE + '" ' + st(4) + '/>';
  s += '<path d="' + HG_BODY + '" fill="' + HG_SPIKE + '"/>' + j(HG_BODY, 146) + '<path d="' + HG_BODY + '" fill="none" ' + st() + '/>';
  s += '<path d="M68 112 C64 82 80 62 100 62 C120 62 136 82 132 112 C128 134 72 134 68 112 Z" fill="' + HG_FACE + '" ' + st(4) + '/>';
  s += '<circle cx="74" cy="64" r="8" fill="' + HG_FACE + '" ' + st(4) + '/><circle cx="126" cy="64" r="8" fill="' + HG_FACE + '" ' + st(4) + '/>';
  s += '<circle cx="80" cy="108" r="6.5" fill="#F7B7BF"/><circle cx="120" cy="108" r="6.5" fill="#F7B7BF"/>';
  const nose = '<ellipse cx="100" cy="102" rx="5.5" ry="4" fill="' + K + '"/>';
  const paw = (x, y) => '<ellipse cx="' + x + '" cy="' + y + '" rx="10" ry="8" fill="' + HG_FACE + '" ' + st() + '/>';
  if (mood === 'win') {
    s += '<path d="M78 92 Q86 82 94 92 M106 92 Q114 82 122 92" fill="none" ' + st(4.5) + '/>' + nose + '<path d="M92 109 Q100 120 108 109 Z" fill="#E5534B" ' + st(3.5) + '/>';
    s += apple(156, 66) + paw(152, 84) + paw(64, 144);
  } else if (mood === 'draw') {
    s += '<path d="M78 90 L94 90 M106 90 L122 90" ' + st(4.5) + '/>' + nose + '<path d="M94 113 q3 -3 6 0 q3 3 6 0" fill="none" ' + st(3.5) + '/>';
    s += apple(100, 142) + paw(84, 146) + paw(116, 146);
  } else if (mood === 'lose') {
    s += nose + '<path d="M94 116 Q100 111 106 116" fill="none" ' + st(3.5) + '/>' + TEAR(74, 100, 10) + TEAR(126, 100, 10);
    s += [[84, 90, 20], [116, 90, -20]].map(([x, y, r]) => '<g transform="rotate(' + r + ' ' + x + ' ' + y + ')"><ellipse cx="' + x + '" cy="' + y + '" rx="13" ry="10" fill="#E8C9A0" ' + st() + '/><path d="M' + (x - 5) + ' ' + (y - 9) + ' l0 5 M' + x + ' ' + (y - 10) + ' l0 5 M' + (x + 5) + ' ' + (y - 9) + ' l0 5" ' + st(2.5) + '/></g>').join('') + apple(34, 176, 12) + '<path d="M54 184 l8 0 M50 176 l7 0" ' + st(3) + '/>';
  } else {
    s += dot(86, 90) + dot(114, 90) + nose + '<path d="M95 110 Q100 114 105 110" fill="none" ' + st(3.5) + '/>';
    s += apple(100, 142) + paw(84, 146) + paw(116, 146);
  }
  return s;
}

// 날쌘 윙어 (표범): spotted, long tail, ball at the feet. Win: fist up with
// speed lines; draw: a side glance; lose: the ball goes flat.
const LP = '#F2C14E', LS = '#6B4A2B', LM = '#FBF1DC';
const LP_BODY = 'M58 112 C44 150 54 186 100 186 C146 186 156 150 142 112 C142 64 124 38 100 38 C76 38 58 64 58 112 Z';
const rosettes = (list) => list.map(([x, y, r = 4.5]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + LS + '" stroke-width="3" stroke-dasharray="5 3"/>').join('');
const ball = (x, y, flat = false) => flat
  ? '<path d="M' + (x - 18) + ' ' + (y + 6) + ' Q' + x + ' ' + (y - 10) + ' ' + (x + 18) + ' ' + (y + 6) + ' Z" fill="#FFFFFF" ' + st(4) + '/><path d="M' + (x - 4) + ' ' + (y + 6) + ' l4 -6 l4 6" fill="' + K + '"/>'
  : '<circle cx="' + x + '" cy="' + y + '" r="14" fill="#FFFFFF" ' + st(4) + '/><path d="M' + x + ' ' + (y - 6) + ' l6 4 l-2 7 l-8 0 l-2 -7 Z" fill="' + K + '"/>';
function leopard(j, mood) {
  let s = limb('M60 170 Q22 172 22 134 Q22 112 38 106', LP, 10) + '<circle cx="38" cy="106" r="5" fill="' + LS + '"/>';
  s += '<circle cx="70" cy="50" r="11" fill="' + LP + '" ' + st() + '/><circle cx="130" cy="50" r="11" fill="' + LP + '" ' + st() + '/><circle cx="70" cy="50" r="4.5" fill="' + LS + '"/><circle cx="130" cy="50" r="4.5" fill="' + LS + '"/>';
  s += '<path d="' + LP_BODY + '" fill="' + LP + '"/>' + j(LP_BODY, 146) + '<path d="' + LP_BODY + '" fill="none" ' + st() + '/>';
  s += rosettes([[100, 52], [72, 76], [130, 74], [64, 106], [138, 108], [86, 58, 3.5], [116, 58, 3.5]]);
  s += '<ellipse cx="100" cy="104" rx="22" ry="14" fill="' + LM + '" ' + st(3.5) + '/>';
  const nose = '<path d="M93 94 L107 94 L100 102 Z" fill="#D9776C" ' + st(3) + '/>';
  const paw = (x, y) => '<ellipse cx="' + x + '" cy="' + y + '" rx="11" ry="9" fill="' + LP + '" ' + st() + '/>';
  if (mood === 'win') {
    s += '<path d="M74 84 Q82 74 90 84 M110 84 Q118 74 126 84" fill="none" ' + st(4.5) + '/>' + nose + '<path d="M88 106 Q100 122 112 106 Z" fill="#E5534B" ' + st(3.5) + '/>';
    s += limb('M140 128 Q164 116 166 92', LP, 12) + paw(166, 86) + paw(60, 146) + '<path d="M176 140 l16 0 M172 152 l18 0 M176 164 l14 0" ' + st(3.5) + '/>' + ball(156, 176);
  } else if (mood === 'draw') {
    s += '<path d="M72 80 L92 80 M108 80 L128 80" ' + st(4) + '/>' + dot(88, 86, 4.5) + dot(124, 86, 4.5) + nose + '<path d="M93 110 L107 110" ' + st(3.5) + '/>';
    s += paw(60, 146) + paw(140, 146) + ball(156, 176);
  } else if (mood === 'lose') {
    s += '<path d="M72 76 L90 72 M128 76 L110 72" ' + st(4) + '/>' + dot(82, 86, 4.5) + dot(118, 86, 4.5) + TEAR(118, 94, 12) + nose + '<path d="M92 113 Q100 106 108 113" fill="none" ' + st(3.5) + '/>';
    s += paw(62, 150) + paw(138, 150) + ball(158, 184, true);
  } else {
    s += '<path d="M74 84 Q82 80 90 84" fill="none" ' + st(4.5) + '/>' + dot(118, 84, 5) + nose + '<path d="M92 108 Q102 114 110 106" fill="none" ' + st(3.5) + '/>';
    s += paw(60, 146) + paw(140, 146) + ball(156, 176);
  }
  return s;
}

const DRAW = { tiger, eagle, seal, magpie, squirrel, dragon, bear, hedgehog, leopard };

// Where things sit on each animal. hat: centre x, top y, scale. scarf:
// centre x, neck y, scale. number: centre x, baseline y, font size (also
// where the towel is held). grip: the free paw that holds a light stick
// (gripWin when that paw is raised in a win). skin: paw colour.
const ANCHORS = {
  tiger:    { hat: [100, 24, 1], scarf: [100, 124, 1], number: [100, 176, 26], grip: [62, 158], gripWin: [33, 86], skin: '#F4B45E' },
  eagle:    { hat: [100, 26, 0.72], scarf: [100, 110, 0.88], number: [100, 180, 24], grip: [64, 138], skin: '#9C7150' },
  seal:     { hat: [88, 84, 0.6], scarf: [92, 150, 0.82], number: [104, 178, 22], grip: [150, 124], skin: '#C7D0D9' },
  magpie:   { hat: [104, 32, 0.8], scarf: [102, 108, 0.9], number: [102, 180, 20], grip: [60, 150], skin: '#2D2D33' },
  squirrel: { hat: [100, 34, 0.8], scarf: [100, 110, 0.86], number: [100, 182, 18], grip: [60, 152], skin: '#C98E5C' },
  dragon:   { hat: [104, 36, 0.92], scarf: [104, 128, 0.96], number: [104, 180, 24], grip: [48, 146], skin: '#7CC48F' },
  bear:     { hat: [100, 26, 1], scarf: [100, 128, 1], number: [100, 180, 24], grip: [58, 154], gripWin: [34, 86], skin: '#F6C343' },
  hedgehog: { hat: [100, 36, 0.8], scarf: [100, 128, 0.86], number: [100, 182, 18], grip: [62, 150], skin: '#F3DDBF' },
  leopard:  { hat: [100, 30, 0.8], scarf: [100, 114, 0.88], number: [100, 182, 22], grip: [60, 146], skin: '#F2C14E' },
};

const esc = (t) => String(t).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));
const ink = (bg) => (luminance(bg) > 0.6 ? K : '#FFFFFF');
// Text colour for a on b: b itself when it stands out, else black or white.
const onColor = (a, b) => (b && Math.abs(luminance(a) - luminance(b)) > 0.35 ? b : ink(a));
const label = (x, y, size, fill, text) =>
  '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="900" font-family="sans-serif" text-anchor="middle" fill="' + fill + '">' + esc(text) + '</text>';

// Favourite player's number on the shirt.
function shirtNumber([x, y, size], jersey, number) {
  return label(x, y, size, ink(jersey.colors[0]), number);
}

// Light stick with a heart in the bulb, held in a paw.
function lightStick([gx, gy], skin, [a, b = '#FFFFFF']) {
  const heart = onColor(a, b);
  return '<g transform="translate(' + gx + ' ' + gy + ') rotate(-16) scale(1.2)">' +
    '<circle cx="0" cy="-38" r="21" fill="' + a + '" opacity="0.28"/>' +
    '<rect x="-4.5" y="-16" width="9" height="34" rx="4" fill="#3A3F4B" ' + st(3.5) + '/>' +
    '<rect x="-7" y="-23" width="14" height="9" rx="3" fill="#D6DAE1" ' + st(3.5) + '/>' +
    '<circle cx="0" cy="-38" r="15" fill="' + a + '" ' + st(4) + '/>' +
    '<path d="M0 -31 C-9 -36 -7 -46 0 -42 C7 -46 9 -36 0 -31 Z" fill="' + heart + '"/>' +
    '<path d="M-8 -44 Q-6 -49 -1 -50" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.8"/>' +
    '<circle cx="0" cy="0" r="9" fill="' + skin + '" ' + st(4) + '/></g>';
}

// Slogan towel held across the belly with the player's name (or 화이팅).
function towel([x, y], skin, [a, b = '#FFFFFF'], name) {
  const top = y - 22;
  const fringe = [0, 7, 14, 21].map((d) => 'M' + (x - 56) + ' ' + (top + 3 + d) + ' l-6 0 M' + (x + 56) + ' ' + (top + 3 + d) + ' l6 0').join(' ');
  return '<path d="' + fringe + '" ' + st(3) + '/>' +
    '<rect x="' + (x - 56) + '" y="' + top + '" width="112" height="28" rx="4" fill="' + a + '" ' + st(4) + '/>' +
    label(x, top + 20, name.length > 4 ? 14 : 17, onColor(a, b), name || '화이팅') +
    '<circle cx="' + (x - 52) + '" cy="' + (top + 14) + '" r="9" fill="' + skin + '" ' + st(4) + '/>' +
    '<circle cx="' + (x + 52) + '" cy="' + (top + 14) + '" r="9" fill="' + skin + '" ' + st(4) + '/>';
}

// Headband with the player's name, in the same frame as the beanie.
function headband([cx, top, sc], [a, b = '#FFFFFF'], name) {
  return '<g transform="translate(' + (cx - 100 * sc) + ' ' + (top - 22 * sc) + ') scale(' + sc + ')">' +
    '<path d="M152 62 L166 54 L164 72 Z M152 64 L168 70 L158 80 Z" fill="' + a + '" ' + st(3.5) + '/>' +
    '<path d="M46 58 Q100 46 154 58 L154 76 Q100 64 46 76 Z" fill="#FFFFFF" ' + st(4.5) + '/>' +
    label(100, 69, name.length > 4 ? 12 : 14, a, name || '화이팅') + '</g>';
}

function hat([cx, top, s], [a, b = a]) {
  const cb = luminance(b) > 0.85 ? '#FFFFFF' : b;
  return `<g transform="translate(${cx - 100 * s} ${top - 22 * s}) scale(${s})"><path d="M50 62 Q52 22 100 22 Q148 22 150 62 Z" fill="${a}" ${st()}/><path d="M44 60 Q100 52 156 60 L156 68 Q100 60 44 68 Z" fill="${cb}" ${st(4.5)}/><circle cx="100" cy="20" r="8" fill="${cb}" ${st(4)}/></g>`;
}
function scarf([cx, y, s], [a, b = a]) {
  const sc = luminance(a) > 0.6 ? K : (luminance(b) > 0.6 ? b : '#FFFFFF');
  return `<g transform="translate(${cx - 100 * s} ${y - 124 * s}) scale(${s})"><path d="M56 124 Q100 140 144 124 L146 138 Q100 154 54 138 Z" fill="${a}" ${st(4.5)}/><path d="M62 132 Q100 146 140 132" fill="none" stroke="${sc}" stroke-width="4"/><path d="M112 140 L120 172 L134 168 L128 138 Z" fill="${a}" ${st(4.5)}/><path d="M118 160 L130 157" stroke="${sc}" stroke-width="4"/></g>`;
}

// Extra marks around the face: stars for a win, a sweat drop for a draw.
const SWEAT = { tiger: [156, 46], eagle: [150, 34], magpie: [150, 46], squirrel: [146, 54], bear: [34, 60], hedgehog: [150, 50], leopard: [148, 44] };
function moodMarks(mood, animal) {
  if (mood === 'win') return `<path d="M178 30 l4 10 l10 2 l-8 6 l2 10 l-8 -6 l-8 6 l2 -10 l-8 -6 l10 -2 Z" fill="#F6C343" ${st(3)}/><path d="M16 40 l3 7 l7 1 l-5 4 l1 7 l-6 -4 l-6 4 l1 -7 l-5 -4 l7 -1 Z" fill="#F6C343" ${st(3)}/>`;
  const at = SWEAT[animal];
  if (mood === 'draw' && at) return `<path d="M${at[0]} ${at[1]} q-6 12 0 16 q6 -4 0 -16 Z" fill="#9CCBF0" ${st(3)}/>`;
  return '';
}

function background(bg) {
  if (bg === 'stadium') return '<rect x="-20" y="-30" width="240" height="250" fill="#DCEBFA"/><path d="M-20 160 Q100 140 220 160 L220 220 L-20 220 Z" fill="#9BD09B"/><path d="M-20 160 Q100 140 220 160" stroke="#FFFFFF" stroke-width="4" fill="none"/>';
  if (bg === 'night') return '<rect x="-20" y="-30" width="240" height="250" fill="#1D2B4F"/><circle cx="30" cy="10" r="10" fill="#FFF2B0"/><circle cx="170" cy="8" r="10" fill="#FFF2B0"/><path d="M-20 162 Q100 142 220 162 L220 220 L-20 220 Z" fill="#3E8B54"/>';
  return '';
}

export const ANIMAL_KEYS = Object.keys(DRAW);

/**
 * @param {object} o
 * @param {string} o.animal      one of ANIMAL_KEYS
 * @param {object} o.jersey      { colors: [a, b, c?], pattern: solid|stripes|hoops|half|sash }
 * @param {string} [o.mood]      idle|win|draw|lose
 * @param {boolean} [o.rain]     losing-streak cloud
 * @param {string[]} [o.scarf]   colours, or null
 * @param {string[]} [o.hat]     colours, or null
 * @param {string} [o.bg]        stadium|night|null
 * @param {string} [o.idPrefix]  unique prefix for clip ids when several drawings share a screen
 */
export function characterSvg({ animal = 'tiger', jersey, mood = 'idle', rain = false, scarf: scarfColors = null, hat: hatColors = null, hatStyle = 'beanie', cheer = null, marking = null, bg = null, idPrefix = 'c' } = {}) {
  const draw = DRAW[animal] || DRAW.tiger;
  let n = 0;
  const ids = { next: () => `${idPrefix}${n++}` };
  const jFill = makeJersey(ids);
  const shirt = jersey && jersey.colors ? jersey : { colors: ['#1E4E9C', '#F6C343'], pattern: 'solid' };
  const j = (bodyD, yTop) => jFill(bodyD, shirt, yTop);
  const anchors = ANCHORS[animal] || ANCHORS.tiger;
  let s = background(bg);
  s += draw(j, mood);
  const name = (marking && marking.name) || '';
  if (marking && marking.number !== '' && marking.number != null && !(cheer && cheer.type === 'towel')) s += shirtNumber(anchors.number, shirt, marking.number);
  if (scarfColors) s += scarf(anchors.scarf, scarfColors);
  if (hatColors) s += hatStyle === 'band' ? headband(anchors.hat, hatColors, name) : hat(anchors.hat, hatColors);
  if (cheer && cheer.type === 'towel') s += towel(anchors.number, anchors.skin, cheer.colors, name);
  if (cheer && cheer.type === 'stick') s += lightStick(mood === 'win' && anchors.gripWin ? anchors.gripWin : anchors.grip, anchors.skin, cheer.colors);
  s += moodMarks(mood, animal);
  if (rain) s += `<path d="M58 6 Q56 -10 74 -8 Q82 -20 100 -14 Q118 -22 126 -8 Q142 -10 140 6 Z" fill="#B7C0CC" ${st(4.5)}/>` +
    [[70, 14], [92, 18], [114, 14], [132, 18]].map(([x, y]) => `<path d="M${x} ${y} l-3 9" stroke="#59A8E8" stroke-width="4" stroke-linecap="round"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -24 200 222">${s}</svg>`;
}

/* ---------- back views (the favourite player's name and number) ---------- */

// Name over a big number, like a real shirt back. Long names shrink. The
// text gets an outline in the shirt colour so it reads on stripes too.
function shirtBack([x, top], jersey, marking) {
  const fill = ink(jersey.colors[0]);
  const edge = jersey.colors[0];
  const name = (marking && marking.name) || '';
  const num = marking && marking.number !== '' && marking.number != null ? String(marking.number) : '';
  const both = (y, size, text) => label(x, y, size, edge, text).replace('<text ', '<text stroke="' + edge + '" stroke-width="' + (size / 5).toFixed(1) + '" stroke-linejoin="round" ') + label(x, y, size, fill, text);
  let s = '';
  if (name) s += both(top + 11, name.length > 4 ? 9 : 11, name.toUpperCase());
  if (num) s += both(top + (name ? 38 : 34), name ? 26 : 30, num);
  return s;
}

// Tiger from behind: back of the head with stripes, tail curling out to the
// side, arms down. Same outline as the front so a flip lines up, but the head
// (and what is worn on it) sits a little higher so the shirt back shows.
const BACK_LIFT = 10;
function tigerBack(j, mood, shirt, marking) {
  const body = 'M62 118 C52 150 58 184 100 184 C142 184 148 150 138 118 Z';
  let s = limb('M134 170 Q164 178 170 152 Q172 140 162 134', TG, 10) + `<path d="M160 138 L170 133" stroke="${TS}" stroke-width="5" stroke-linecap="round"/>`;
  s += limb('M66 134 Q54 146 62 158', TG, 13) + limb('M134 134 Q146 146 138 158', TG, 13);
  s += `<path d="${body}" fill="${TG}"/>` + j(body, 128) + `<path d="${body}" fill="none" ${st()}/>`;
  s += shirtBack([100, 134], shirt, marking);
  s += `<ellipse cx="84" cy="186" rx="13" ry="7" fill="${TG}" ${st()}/><ellipse cx="116" cy="186" rx="13" ry="7" fill="${TG}" ${st()}/>`;
  s += `<g transform="translate(0 -${BACK_LIFT})">`;
  s += `<circle cx="64" cy="46" r="14" fill="${TG}" ${st()}/><circle cx="136" cy="46" r="14" fill="${TG}" ${st()}/>`;
  s += `<path d="M38 88 C34 54 62 34 100 34 C138 34 166 54 162 88 C160 118 134 132 100 132 C66 132 40 118 38 88 Z" fill="${TG}" ${st()}/>`;
  s += `<path d="M92 38 L94 56 M100 36 L100 58 M108 38 L106 56 M42 72 L56 76 M40 88 L54 88 M158 72 L144 76 M160 88 L146 88 M94 108 L95 122 M106 108 L105 122" fill="none" stroke="${TS}" stroke-width="5" stroke-linecap="round"/>`;
  s += '</g>';
  return s;
}

// Mirror a piece of a front drawing around x = axis (what was on the right
// is on the left when seen from behind).
const mirror = (axis, svg) => '<g transform="translate(' + axis * 2 + ' 0) scale(-1 1)">' + svg + '</g>';

// 쿨한 에이스 from behind: crest, folded wings, tail feathers and the
// sunglasses strap round the back of the head.
function eagleBack(j, mood, shirt, marking) {
  const B = '#9C7150', D = '#7A5538';
  const body = 'M56 110 C40 150 52 188 100 188 C148 188 160 150 144 110 C140 60 124 30 100 30 C76 30 60 60 56 110 Z';
  let s = '<path d="M84 180 L88 198 L100 186 L112 198 L116 180 Z" fill="' + D + '" ' + st(4) + '/>';
  s += '<path d="M90 34 L96 18 L100 32 L106 16 L110 34" fill="' + D + '" ' + st(4) + '/>';
  s += '<path d="' + body + '" fill="' + B + '"/>' + j(body, 124) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += shirtBack([100, 130], shirt, marking);
  s += '<path d="M62 70 Q100 82 138 70" fill="none" ' + st(5) + '/>';
  const wing = '<path d="M58 104 C42 134 48 168 70 178 C68 150 68 124 58 104 Z" fill="' + D + '" ' + st(4) + '/>';
  s += wing + mirror(100, wing);
  return s;
}

// 응원단장 from behind: all black with blue wings, tail and megaphone bell
// peeking out on the other side.
function magpieBack(j, mood, shirt, marking) {
  const Bk = '#2D2D33';
  const body = 'M50 120 C46 70 70 40 104 40 C140 40 158 72 154 120 C152 166 132 186 102 186 C70 186 52 166 50 120 Z';
  const horn = '<path d="M130 92 L176 62 L186 104 L134 106 Z" fill="#F6C343" ' + st() + '/><ellipse cx="181" cy="83" rx="7" ry="21" fill="#F6C343" ' + st() + '/>';
  let s = mirror(102, '<path d="M140 140 L196 186 L186 194 L130 160 Z" fill="#34405E" ' + st() + '/>');
  s += mirror(102, mood === 'lose' ? '<g transform="rotate(48 134 108)">' + horn + '</g>' : horn);
  s += '<path d="' + body + '" fill="' + Bk + '"/>' + j(body, 124) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += shirtBack([102, 130], shirt, marking);
  const wing = '<path d="M52 104 C40 130 50 162 70 168 C72 140 68 118 52 104 Z" fill="#34405E" ' + st(4) + '/><path d="M54 114 C50 128 54 140 62 146 C64 134 62 122 54 114 Z" fill="#fff"/>';
  s += wing + mirror(102, wing);
  s += mirror(102, '<ellipse cx="132" cy="112" rx="11" ry="9" fill="' + Bk + '" ' + st() + '/>');
  return s;
}

// 기록왕 from behind: the dark back stripe, tail on the other side, paws down.
function squirrelBack(j, mood, shirt, marking) {
  const Br = '#C98E5C';
  const body = 'M56 112 C46 150 56 186 100 186 C144 186 154 150 144 112 C146 66 126 40 100 40 C74 40 54 66 56 112 Z';
  let s = mirror(100, '<path d="M140 176 C196 178 200 104 168 90 C146 82 134 104 150 114 C170 124 170 160 140 166 Z" fill="' + Br + '" ' + st() + '/>');
  s += '<path d="M66 56 L58 28 L82 46 Z" fill="' + Br + '" ' + st(4) + '/><path d="M134 56 L142 28 L118 46 Z" fill="' + Br + '" ' + st(4) + '/>';
  s += '<path d="' + body + '" fill="' + Br + '"/>' + j(body, 124) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += '<path d="M95 46 Q100 44 105 46 L104 118 L96 118 Z" fill="#8A5A30"/>';
  s += shirtBack([100, 130], shirt, marking);
  s += '<ellipse cx="58" cy="146" rx="10" ry="8" fill="' + Br + '" ' + st() + '/><ellipse cx="142" cy="146" rx="10" ry="8" fill="' + Br + '" ' + st() + '/>';
  return s;
}

// 장난꾸러기 from behind: spikes down the back, tail and flag on the other side.
function dragonBack(j, mood, shirt, marking) {
  const Gr = '#7CC48F', Sp = '#5FAE75';
  const body = 'M44 120 C40 74 66 42 104 42 C146 42 168 72 164 110 C162 150 150 186 104 186 C60 186 46 160 44 120 Z';
  let s = mirror(104, '<path d="M40 140 L10 120 L20 152 Z" fill="' + Gr + '" ' + st() + '/>');
  s += '<path d="M84 46 L90 26 L100 42 L110 24 L118 46" fill="' + Sp + '" ' + st(4) + '/>';
  s += '<path d="' + body + '" fill="' + Gr + '"/>' + j(body, 128) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += [58, 78, 98].map((y) => '<path d="M96 ' + (y + 10) + ' L104 ' + y + ' L112 ' + (y + 10) + ' Z" fill="' + Sp + '" ' + st(3.5) + '/>').join('');
  s += shirtBack([104, 134], shirt, marking);
  const droop = mood === 'draw' || mood === 'lose';
  s += mirror(104, '<path d="M160 160 L170 40" ' + st(5) + '/>' +
    (droop ? '<path d="M170 42 L186 48 L180 80 L166 72 Z" fill="#F6CF3F" ' + st(4) + '/>' : '<path d="M170 42 L198 54 L166 70 Z" fill="#F6CF3F" ' + st(4) + '/>') +
    '<ellipse cx="156" cy="146" rx="11" ry="9" fill="' + Gr + '" ' + st() + '/>');
  return s;
}

// 느긋한 먹보 from behind: a round grey back with spots, rear flippers on the
// other side, and the hotdog held up over the shoulder.
function sealBack(j, mood, shirt, marking) {
  const G = '#C7D0D9';
  const body = 'M24 140 C24 104 56 86 96 88 C140 90 176 112 176 150 C176 176 150 184 100 184 C50 184 24 172 24 140 Z';
  const flipped = mirror(100, '<path d="' + body + '" fill="' + G + '"/>');
  let s = mirror(100, '<path d="M168 168 Q190 160 194 174 Q184 186 166 180" fill="' + G + '" ' + st() + '/>');
  if (mood !== 'lose') {
    s += mirror(100, '<g transform="rotate(-14 44 120)"><rect x="34" y="62" width="22" height="46" rx="11" fill="#E9A24E" ' + st(4) + '/><path d="M38 72 Q45 76 52 72 M38 82 Q45 86 52 82 M38 92 Q45 96 52 92" stroke="#E5534B" stroke-width="3" fill="none"/></g>');
  }
  s += flipped + mirror(100, j(body, 124)) + mirror(100, '<path d="' + body + '" fill="none" ' + st() + '/>');
  s += '<circle cx="64" cy="112" r="3.5" fill="#A5B1BE"/><circle cx="80" cy="104" r="2.5" fill="#A5B1BE"/><circle cx="136" cy="108" r="3" fill="#A5B1BE"/>';
  s += shirtBack([104, 130], shirt, marking);
  s += mirror(100, '<ellipse cx="34" cy="124" rx="11" ry="8" transform="rotate(-40 34 124)" fill="' + G + '" ' + st() + '/>');
  return s;
}

// 든든한 골키퍼 from behind: the round head lifted like the tiger's, a stub
// tail, gloves hanging at the sides.
function bearBack(j, mood, shirt, marking) {
  const body = 'M60 120 C50 152 56 186 100 186 C144 186 150 152 140 120 Z';
  let s = limb('M66 134 Q54 146 60 156', BR, 13) + limb('M134 134 Q146 146 140 156', BR, 13);
  s += '<path d="' + body + '" fill="' + BR + '"/>' + j(body, 128) + '<path d="' + body + '" fill="none" ' + st() + '/>';
  s += shirtBack([100, 134], shirt, marking);
  s += glove(60, 158) + glove(140, 158);
  s += '<g transform="translate(0 -' + BACK_LIFT + ')">';
  s += '<circle cx="62" cy="46" r="14" fill="' + BR + '" ' + st() + '/><circle cx="138" cy="46" r="14" fill="' + BR + '" ' + st() + '/>';
  s += '<path d="' + BEAR_HEAD + '" fill="' + BR + '" ' + st() + '/>';
  s += '</g>';
  return s;
}

// 수줍은 막내 from behind: all spikes on top, the apple peeking out on the
// other side.
function hedgehogBack(j, mood, shirt, marking) {
  let s = '<path d="' + HG_SPIKES + '" fill="' + HG_SPIKE + '" ' + st(4) + '/>';
  s += '<circle cx="74" cy="64" r="8" fill="' + HG_FACE + '" ' + st(4) + '/><circle cx="126" cy="64" r="8" fill="' + HG_FACE + '" ' + st(4) + '/>';
  s += '<path d="' + HG_BODY + '" fill="' + HG_SPIKE + '"/>' + j(HG_BODY, 124) + '<path d="' + HG_BODY + '" fill="none" ' + st() + '/>';
  s += [[80, 60], [100, 52], [120, 60], [70, 88], [90, 80], [110, 80], [130, 88], [84, 106], [116, 106]]
    .map(([x, y]) => '<path d="M' + (x - 5) + ' ' + (y + 8) + ' L' + x + ' ' + y + ' L' + (x + 5) + ' ' + (y + 8) + '" fill="none" stroke="#5C4434" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>').join('');
  s += shirtBack([100, 130], shirt, marking);
  s += '<ellipse cx="58" cy="146" rx="10" ry="8" fill="' + HG_FACE + '" ' + st() + '/><ellipse cx="142" cy="146" rx="10" ry="8" fill="' + HG_FACE + '" ' + st() + '/>';
  return s;
}

// 날쌘 윙어 from behind: spotted back of the head, tail on the other side,
// the ball at the other foot.
function leopardBack(j, mood, shirt, marking) {
  let s = mirror(100, limb('M60 170 Q22 172 22 134 Q22 112 38 106', LP, 10) + '<circle cx="38" cy="106" r="5" fill="' + LS + '"/>');
  s += '<circle cx="70" cy="50" r="11" fill="' + LP + '" ' + st() + '/><circle cx="130" cy="50" r="11" fill="' + LP + '" ' + st() + '/>';
  s += '<path d="' + LP_BODY + '" fill="' + LP + '"/>' + j(LP_BODY, 124) + '<path d="' + LP_BODY + '" fill="none" ' + st() + '/>';
  s += rosettes([[100, 54], [76, 70], [124, 70], [66, 98], [134, 98], [92, 86, 3.5], [110, 90, 3.5]]);
  s += shirtBack([100, 130], shirt, marking);
  s += '<ellipse cx="60" cy="146" rx="11" ry="9" fill="' + LP + '" ' + st() + '/><ellipse cx="140" cy="146" rx="11" ry="9" fill="' + LP + '" ' + st() + '/>';
  s += mirror(100, mood === 'lose' ? ball(158, 184, true) : ball(156, 176));
  return s;
}

// Where worn things sit on a back view, when it differs from the front:
// the tiger's head is lifted, the seal is seen from behind its round back.
const BACK_ANCHORS = {
  tiger: { hat: [100, 14, 1], scarf: [100, 114, 1] },
  seal: { hat: [100, 70, 0.6], scarf: [100, 106, 0.86] },
  eagle: { scarf: [100, 104, 0.88] },
  magpie: { scarf: [102, 102, 0.9] },
  squirrel: { scarf: [100, 104, 0.86] },
  dragon: { scarf: [104, 112, 0.96] },
  bear: { hat: [100, 16, 1], scarf: [100, 118, 1] },
  hedgehog: { scarf: [100, 104, 0.86] },
  leopard: { scarf: [100, 104, 0.88] },
};

const BACK = { tiger: tigerBack, eagle: eagleBack, magpie: magpieBack, squirrel: squirrelBack, dragon: dragonBack, seal: sealBack, bear: bearBack, hedgehog: hedgehogBack, leopard: leopardBack };
export const hasBackView = (animal) => !!BACK[animal];

function headbandBack([cx, top, sc], [a]) {
  return '<g transform="translate(' + (cx - 100 * sc) + ' ' + (top - 22 * sc) + ') scale(' + sc + ')">' +
    '<path d="M46 58 Q100 46 154 58 L154 76 Q100 64 46 76 Z" fill="#FFFFFF" ' + st(4.5) + '/>' +
    '<path d="M100 66 L88 86 L96 88 Z M100 66 L112 86 L104 88 Z" fill="' + a + '" ' + st(3.5) + '/>' +
    '<circle cx="100" cy="64" r="6" fill="' + a + '" ' + st(3.5) + '/></g>';
}
function scarfBack([cx, y, s], [a, b = a]) {
  const sc = luminance(a) > 0.6 ? K : (luminance(b) > 0.6 ? b : '#FFFFFF');
  return `<g transform="translate(${cx - 100 * s} ${y - 124 * s}) scale(${s})"><path d="M56 124 Q100 134 144 124 L146 136 Q100 146 54 136 Z" fill="${a}" ${st(4.5)}/><path d="M62 130 Q100 140 140 130" fill="none" stroke="${sc}" stroke-width="4"/></g>`;
}

/**
 * The character seen from behind, wearing the same things. Returns null for
 * animals without a back drawing yet (see hasBackView). The towel is held in
 * front, so it does not show; a light stick moves to the other paw.
 */
export function characterBackSvg({ animal = 'tiger', jersey, mood = 'idle', scarf: scarfColors = null, hat: hatColors = null, hatStyle = 'beanie', cheer = null, marking = null, bg = null, idPrefix = 'cb' } = {}) {
  const draw = BACK[animal];
  if (!draw) return null;
  let n = 0;
  const ids = { next: () => `${idPrefix}${n++}` };
  const jFill = makeJersey(ids);
  const shirt = jersey && jersey.colors ? jersey : { colors: ['#1E4E9C', '#F6C343'], pattern: 'solid' };
  const a = ANCHORS[animal];
  let s = background(bg);
  s += draw((bodyD, yTop) => jFill(bodyD, shirt, yTop), mood, shirt, marking);
  const at = { ...a, ...BACK_ANCHORS[animal] };
  if (scarfColors) s += scarfBack(at.scarf, scarfColors);
  if (hatColors) s += hatStyle === 'band' ? headbandBack(at.hat, hatColors) : hat(at.hat, hatColors);
  if (cheer && cheer.type === 'stick') s += lightStick([200 - a.grip[0], a.grip[1]], a.skin, cheer.colors);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -24 200 222">${s}</svg>`;
}

// Shirt seen from the back with the marking, for animals without a back view.
export function jerseyBackSvg(jersey, marking, idPrefix = 'jb') {
  const shirt = 'M30 20 L42 13 Q50 18 58 13 L70 20 L82 36 L70 43 L66 38 L66 80 L34 80 L34 38 L30 43 L18 36 Z';
  const j = jersey && jersey.colors ? jersey : { colors: ['#1E4E9C', '#F6C343'], pattern: 'solid' };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 6 76 80"><clipPath id="${idPrefix}"><path d="${shirt}"/></clipPath><g clip-path="url(#${idPrefix})">${patternFill(j, 18, 12, 64, 70, 8)}</g><path d="${shirt}" fill="none" ${st(4)}/>${shirtBack([50, 24], j, marking)}</svg>`;
}

// Small shirt icon for the closet grid.
export function jerseyIconSvg(jersey, idPrefix = 'ji') {
  const shirt = 'M30 20 L42 13 Q50 22 58 13 L70 20 L82 36 L70 43 L66 38 L66 80 L34 80 L34 38 L30 43 L18 36 Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="12 6 76 80"><clipPath id="${idPrefix}"><path d="${shirt}"/></clipPath><g clip-path="url(#${idPrefix})">${patternFill(jersey, 18, 12, 64, 70, 8)}</g><path d="${shirt}" fill="none" ${st(4)}/></svg>`;
}

export function scarfIconSvg(colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 100 120 90">${scarf([100, 124, 1], colors)}</svg>`;
}
export function hatIconSvg(colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 6 128 70">${hat([100, 22, 1], colors)}</svg>`;
}
export function cheerIconSvg(type, colors, name = '') {
  if (type === 'towel') return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="34 70 132 60">' + towel([100, 112], '#FFFFFF00', colors, name).replace(/<circle[^>]*\/>/g, '') + '</svg>';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="58 22 84 100">' + lightStick([100, 96], 'none', colors).replace(/<circle cx="0" cy="0"[^>]*\/>/, '') + '</svg>';
}
export function headbandIconSvg(colors, name = '') {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 30 140 60">' + headband([100, 22, 1], colors, name) + '</svg>';
}
export function backgroundIconSvg(bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${background(bg)}</svg>`;
}
