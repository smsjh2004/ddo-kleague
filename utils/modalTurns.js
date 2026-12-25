// iOS shows one modal at a time over a given screen. Opening a second one while
// the first is up, or still closing, is ignored for good. So the modals of one
// screen take turns: the next opens only when the one before it is gone.
const CLOSING_MS = 600;

export function createTurns(closingMs = CLOSING_MS) {
  const waiting = [];
  let busy = false;

  const next = () => {
    busy = waiting.length > 0;
    if (busy) waiting.shift().open();
  };

  // Calls open() when it is this modal's turn. Returns the function to call
  // once the modal closes, or no longer wants to open.
  return function enter(open) {
    const entry = { open };
    waiting.push(entry);
    if (!busy) next();
    let left = false;
    return () => {
      if (left) return;
      left = true;
      const at = waiting.indexOf(entry);
      if (at >= 0) waiting.splice(at, 1);
      else setTimeout(next, closingMs);
    };
  };
}
