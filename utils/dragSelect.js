// Selecting a run of rows with one finger. Pure, so it can be tested in node.
// `rows` are in order from the top: { id, top }, in the list's own coordinates.

// The row under `y`; above the first or below the last it is that one.
export function rowAt(rows, y) {
  let found = 0;
  while (found + 1 < rows.length && rows[found + 1].top <= y) found += 1;
  return found;
}

// What is picked once the finger went from one row to another. It starts from
// `base` each time, so going back gives the rows back as they were.
export function pickRange(base, rows, from, to, on) {
  const next = new Set(base);
  for (let i = Math.min(from, to); i <= Math.max(from, to); i += 1) {
    if (on) next.add(rows[i].id);
    else next.delete(rows[i].id);
  }
  return next;
}

// Points to scroll per frame while the finger is near the top or bottom edge,
// faster the closer it gets.
const EDGE = 90;
const FASTEST = 11;
export function edgeSpeed(y, height) {
  const up = (EDGE - y) / EDGE;
  const down = (y - (height - EDGE)) / EDGE;
  if (up > 0) return -Math.min(1, up) * FASTEST;
  return down > 0 ? Math.min(1, down) * FASTEST : 0;
}
