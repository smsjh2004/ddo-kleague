// Layers a screen's redesign tokens over its original StyleSheet entries.
// Keys in `overrides` replace only the properties they name.
export function restyle(base, overrides) {
  const out = { ...base };
  Object.keys(overrides).forEach((key) => {
    out[key] = { ...(base[key] || {}), ...overrides[key] };
  });
  return out;
}
