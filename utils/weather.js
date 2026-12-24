// A diary keeps the day's weather as text. The four usual kinds carry an emoji,
// as they always have; anything else is what the fan typed.
export const WEATHERS = ['☀️맑음', '☁️흐림', '🌧️비', '❄️눈'];
export const OTHER_WEATHER = '기타';
export const MAX_WEATHER = 10;

export const isOwnWeather = (value) => !!value && !WEATHERS.includes(value);

// What to save for a typed weather. Typing 비 is the same as picking it.
export function ownWeather(text) {
  const typed = (text || '').trim();
  return WEATHERS.find((w) => w.endsWith(typed) && w.replace(/^[^\p{L}]+/u, '') === typed) || typed || OTHER_WEATHER;
}

// The four kinds, plus everything typed counted together as 기타.
export function weatherCells(list) {
  const own = list.filter((w) => isOwnWeather(w.name));
  const usual = list.filter((w) => !isOwnWeather(w.name));
  if (own.length === 0) return usual;
  const sum = (key) => own.reduce((n, w) => n + w[key], 0);
  const total = sum('total');
  const wins = sum('wins');
  return [...usual, { name: OTHER_WEATHER, wins, draws: sum('draws'), losses: sum('losses'), total, winRate: total > 0 ? (wins / total) * 100 : 0 }];
}
