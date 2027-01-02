// When each ticket of a bulk register is on top, in ms from the start. Each turn
// is shorter than the one before, and the more games there are the faster it
// goes, so a whole season still ends within about six seconds.
const LEAD = 300;
const REST = 620; // the last ticket stays a moment

export function flipPlan(count) {
  const first = Math.max(480, 820 - 30 * count);
  const floor = Math.min(240, Math.max(60, 2200 / Math.max(1, count)));
  const turns = [];
  let at = LEAD;
  for (let i = 0; i < count; i += 1) {
    const length = Math.round(Math.max(floor, first * 0.8 ** i));
    turns.push({ start: at, land: Math.round(at + length * 0.5), leave: Math.round(at + length * 0.82), length });
    at += length;
  }
  return { turns, end: count ? turns[count - 1].land + REST : 0 };
}
