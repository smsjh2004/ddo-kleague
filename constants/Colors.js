import { hexToHsl, hslToHex } from '../utils/colorUtils';

const DEFAULT_NAVY = '#001C48';
const DEFAULT_RED = '#E02D1F';

export const Colors = {
  light: {
    primary: '#001C48', // Navy
    accent: '#E02D1F',  // Red
    textMain: '#001C48',
    textBody: '#101828',
    textMuted: '#5B6578',
    bgBody: '#F6F7F9',
    bgApp: '#FFFFFF',
    bgCard: '#FFFFFF',
    bgCardHover: '#F2F4F7',
    bgInput: '#FFFFFF',
    bgTag: '#EEF1F5',
    borderColor: '#E4E7EC',
    dividerColor: 'rgba(0, 0, 0, 0.06)',
    brandNavy: '#001C48',
    brandRed: '#E02D1F',
    brandGrey: '#C6C8CA',
  },
  dark: {
    primary: '#FFFFFF', // High-contrast White
    accent: '#E02D1F',  // Red Accent
    textMain: '#FFFFFF',
    textBody: '#F2F4F7',
    textMuted: '#98A2B3',
    bgBody: '#0E1116',  // Near Black
    bgApp: '#171B22',   // Charcoal
    bgCard: '#171B22',
    bgCardHover: '#222833',
    bgInput: '#0E1116',
    bgTag: '#222833',
    borderColor: '#2A303B',
    dividerColor: 'rgba(255, 255, 255, 0.08)',
    brandNavy: '#E02D1F',
    brandRed: '#E02D1F',
    brandGrey: '#C6C8CA',
  }
};

// Overrides the built-in navy/red brand duality with a single accent color
// across both themes (e.g. the user's supported team's color). Mutates the
// shared Colors object in place - every screen reads `Colors[theme]` fresh
// on each render, so this takes effect immediately without prop threading.
// Pass a falsy value to restore the original navy(light)/red(dark) defaults.
//
// The exact chosen color is never used as-is: light mode gets a lightness
// ceiling (stays dark enough to read on white surfaces) and dark mode gets a
// lightness floor (stays bright enough to read on near-black surfaces) - a
// very dark custom pick would otherwise turn text/labels invisible in dark
// mode, and a very light pick would wash out on light mode's white cards.
export function applyAccentColor(hex) {
  if (!hex) {
    Colors.light.brandNavy = DEFAULT_NAVY;
    Colors.light.brandRed = DEFAULT_RED;
    Colors.dark.brandNavy = DEFAULT_RED;
    Colors.dark.brandRed = DEFAULT_RED;
    return;
  }
  const { h, s, l } = hexToHsl(hex);
  const lightVariant = hslToHex(h, s, Math.min(l, 45));
  const darkVariant = hslToHex(h, s, Math.max(l, 55));
  Colors.light.brandNavy = lightVariant;
  Colors.light.brandRed = lightVariant;
  Colors.dark.brandNavy = darkVariant;
  Colors.dark.brandRed = darkVariant;
}
