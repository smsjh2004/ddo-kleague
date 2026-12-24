import test from 'node:test';
import assert from 'node:assert/strict';
import { accentVariants, contrast, hexToHsv, hsvToHex } from '../utils/colorUtils.js';
import { TEAM_COLORS } from '../constants/TeamData.js';

test('a color survives the picker and back', () => {
  for (const hex of ['#f26522', '#000080', '#ffffff', '#000000', '#808080', '#ffd400', '#12a594', '#ff0000']) {
    const { h, s, v } = hexToHsv(hex);
    assert.equal(hsvToHex(h, s, v), hex);
  }
  assert.equal(hsvToHex(360, 1, 1), '#ff0000');
});

test('any picked color stays readable in both themes', () => {
  const picks = Object.values(TEAM_COLORS).flatMap((t) => t.colors);
  for (let h = 0; h < 360; h += 15) for (const s of [0, 0.5, 1]) for (const v of [0, 0.5, 1]) picks.push(hsvToHex(h, s, v));
  for (const hex of picks) {
    const { light, dark } = accentVariants(hex);
    assert.ok(contrast(light, '#FFFFFF') >= 3, `${hex} light ${light}`);
    assert.ok(contrast(dark, '#FFFFFF') >= 3, `${hex} dark ${dark}`);
    assert.ok(contrast(dark, '#171B22') >= 3, `${hex} dark card ${dark}`);
  }
});
