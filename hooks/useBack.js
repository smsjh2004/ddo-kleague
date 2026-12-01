import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

// Android system Back for screens that are not Modals (Modals handle Back
// themselves through onRequestClose).
//
// The innermost open screen must win. Effects run child-first, so the order
// they register in is the wrong way round; render order is parent-first, so
// each component takes a number when it first renders and the highest active
// number handles the press.
let nextId = 0;
const layers = new Map();
let subscription = null;

function handlePress() {
  const ids = [...layers.keys()].sort((a, b) => b - a);
  if (ids.length === 0) return false;
  layers.get(ids[0]).current();
  return true;
}

export default function useBack(active, onBack) {
  const [id] = useState(() => ++nextId);
  const handler = useRef(onBack);
  handler.current = onBack;

  useEffect(() => {
    if (!active) return undefined;
    layers.set(id, handler);
    if (!subscription) subscription = BackHandler.addEventListener('hardwareBackPress', handlePress);
    return () => {
      layers.delete(id);
      if (layers.size === 0 && subscription) {
        subscription.remove();
        subscription = null;
      }
    };
  }, [active, id]);
}
