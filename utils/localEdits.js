// Remembers list edits so they can be replayed over data that was requested
// before the edit happened. Each change is a pure (rows) => rows function.
export function createEditLog() {
  const edits = new Map();
  return {
    add(name, change) {
      if (!edits.has(name)) edits.set(name, []);
      edits.get(name).push(change);
    },
    replay(name, rows) {
      return (edits.get(name) || []).reduce((next, change) => change(next), rows);
    },
  };
}

export const upsertById = (item) => (rows) => (rows.some((row) => row.id === item.id)
  ? rows.map((row) => (row.id === item.id ? item : row))
  : [item, ...rows]);

export const removeWhere = (matches) => (rows) => rows.filter((row) => !matches(row));
