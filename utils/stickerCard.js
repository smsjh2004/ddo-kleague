// Layout rules for the 다꾸 card editor. Pure, so they can be tested in node.
// Positions are fractions of the card (0..1, sticker centre) so the same
// layout fits any screen and the 1080 x 1350 export.

export const FRAMES = [
  { key: 'polaroid', label: '폴라로이드' },
  { key: 'photocard', label: '포토카드' },
  { key: 'grid', label: '모눈 노트' },
];

export const CARD_RATIO = 1.25; // height / width
export const MAX_STICKERS = 30;

let seq = 0;
export const newId = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function defaultCard(log, mood) {
  const hasPhoto = Array.isArray(log?.photos) && log.photos.length > 0;
  const items = [
    { type: 'ticket', x: 0.27, y: 0.12, scale: 1.15, rot: -6 },
    { type: 'date', x: 0.84, y: 0.13, scale: 0.85, rot: 0 },
    { type: 'character', mood, x: 0.79, y: 0.79, scale: 1.3, rot: 0 },
    { type: 'heart', x: 0.1, y: 0.66, scale: 0.55, rot: -12 },
  ];
  if (log?.stadium) items.push({ type: 'memo', text: log.stadium, color: 0, x: 0.33, y: 0.9, scale: 1.25, rot: -3 });
  return {
    frame: hasPhoto ? 'polaroid' : 'grid',
    photo: hasPhoto ? 0 : -1,
    items: items.map((it, i) => ({ id: newId(), z: i, ...it })),
  };
}

// Saved data may be old or broken; keep what is usable.
export function normalizeCard(saved, log, mood) {
  if (!saved || typeof saved !== 'object' || !Array.isArray(saved.items)) return defaultCard(log, mood);
  const photos = Array.isArray(log?.photos) ? log.photos.length : 0;
  const frame = FRAMES.some((f) => f.key === saved.frame) ? saved.frame : 'polaroid';
  const photo = Number.isInteger(saved.photo) && saved.photo >= 0 && saved.photo < photos ? saved.photo : -1;
  const items = saved.items
    .filter((it) => it && typeof it.type === 'string' && Number.isFinite(it.x) && Number.isFinite(it.y))
    .slice(0, MAX_STICKERS)
    .map((it, i) => ({
      ...it,
      id: typeof it.id === 'string' ? it.id : newId(),
      x: clamp(it.x, 0, 1),
      y: clamp(it.y, 0, 1),
      scale: clamp(Number.isFinite(it.scale) ? it.scale : 1, 0.3, 4),
      rot: Number.isFinite(it.rot) ? it.rot % 360 : 0,
      z: Number.isFinite(it.z) ? it.z : i,
    }));
  return { frame, photo, items };
}

const topZ = (items) => items.reduce((m, it) => Math.max(m, it.z || 0), 0) + 1;

export function addItem(card, item) {
  if (card.items.length >= MAX_STICKERS) return card;
  // New stickers land near the middle, a little apart from each other.
  const n = card.items.length % 5;
  return {
    ...card,
    items: [...card.items, { id: newId(), x: 0.5 + (n - 2) * 0.04, y: 0.45 + (n - 2) * 0.04, scale: 1, rot: 0, ...item, z: topZ(card.items) }],
  };
}

export function moveItem(card, id, dx, dy) {
  return { ...card, items: card.items.map((it) => (it.id === id ? { ...it, x: clamp(it.x + dx, 0, 1), y: clamp(it.y + dy, 0, 1) } : it)) };
}

export function transformItem(card, id, scaleBy = 1, rotBy = 0) {
  return {
    ...card,
    items: card.items.map((it) => (it.id === id
      ? { ...it, scale: clamp(it.scale * scaleBy, 0.3, 4), rot: (it.rot + rotBy) % 360 }
      : it)),
  };
}

export function raiseItem(card, id) {
  const z = topZ(card.items);
  return { ...card, items: card.items.map((it) => (it.id === id ? { ...it, z } : it)) };
}

export function removeItem(card, id) {
  return { ...card, items: card.items.filter((it) => it.id !== id) };
}

export function updateItem(card, id, patch) {
  return { ...card, items: card.items.map((it) => (it.id === id ? { ...it, ...patch } : it)) };
}

const MOODS = ['idle', 'win', 'draw', 'lose'];
export const nextMood = (mood) => MOODS[(MOODS.indexOf(mood) + 1) % MOODS.length];
