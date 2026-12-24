// Color conversion for the color picker and the accent-color override
// (constants/Colors.js).

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function hexToHsl(hex) {
  if (!hex || !/^#([0-9a-fA-F]{6})$/.test(hex)) return { h: 210, s: 80, l: 30 };
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0));
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

// h: 0-360, s and v: 0-1.
export function hsvToHex(h, s, v) {
  const l = v * (1 - s / 2);
  const edge = Math.min(l, 1 - l);
  return hslToHex(h % 360, edge > 0 ? ((v - l) / edge) * 100 : 0, l * 100);
}

export function hexToHsv(hex) {
  const { h, s, l } = hexToHsl(hex);
  const light = l / 100;
  const v = light + (s / 100) * Math.min(light, 1 - light);
  return { h, s: v > 0 ? 2 * (1 - light / v) : 0, v };
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const READABLE = 3; // WCAG minimum for bold text and icons
const DARK_CARD = '#171B22';

// The picked color as each theme shows it. Buttons carry white text in both
// themes, and the dark theme also writes in this color on its cards, so the
// lightness moves until those can be read. Hue and saturation stay.
export function accentVariants(hex) {
  const { h, s, l } = hexToHsl(hex);
  const at = (lightness) => hslToHex(h, s, lightness);
  const underWhiteText = (from) => {
    let lightness = from;
    while (contrast(at(lightness), '#FFFFFF') < READABLE) lightness -= 1;
    return lightness;
  };
  let dark = Math.max(l, 55);
  while (contrast(at(dark), DARK_CARD) < READABLE) dark += 1;
  return { light: at(underWhiteText(Math.min(l, 45))), dark: at(underWhiteText(dark)) };
}
