import { useCallback, useEffect, useRef, useState } from 'react';
import { haptic } from '../utils/motion';
import { edgeSpeed, pickRange, rowAt } from '../utils/dragSelect';

// Hold a row, then slide: every row on the way is picked (or cleared, when the
// first one was picked), and the list scrolls by itself near its edges. Touches
// reach `area` even while a row holds them, so no responder is taken over.
// `getRows` gives the rows that can be picked, see utils/dragSelect.
export default function useDragSelect({ getRows, picked, onPick }) {
  const areaRef = useRef(null);
  const listRef = useRef(null);
  const drag = useRef(null);
  const scroll = useRef({ y: 0, content: 0 }).current;
  const [dragging, setDragging] = useState(false);
  const latest = useRef({});
  latest.current = { getRows, picked, onPick };

  const end = useCallback(() => {
    if (!drag.current) return;
    cancelAnimationFrame(drag.current.frame);
    drag.current = null;
    setDragging(false);
  }, []);
  useEffect(() => end, [end]);

  const follow = () => {
    const d = drag.current;
    if (!d?.area) return;
    const at = rowAt(d.rows, d.y - d.area.top + scroll.y);
    if (at === d.at) return;
    d.at = at;
    haptic.select();
    latest.current.onPick(pickRange(d.base, d.rows, d.from, at, d.on));
  };

  const tick = () => {
    const d = drag.current;
    if (!d) return;
    // Only once the finger has moved: holding a row at the edge must not scroll.
    const speed = d.moved && d.area ? edgeSpeed(d.y - d.area.top, d.area.height) : 0;
    const y = Math.max(0, Math.min(scroll.content - (d.area?.height || 0), scroll.y + speed));
    if (speed && y !== scroll.y) {
      scroll.y = y;
      listRef.current?.scrollTo({ y, animated: false });
      follow();
    }
    d.frame = requestAnimationFrame(tick);
  };

  // For a row's onLongPress.
  const begin = useCallback((id, event) => {
    const rows = latest.current.getRows();
    const from = rows.findIndex((row) => row.id === id);
    if (from < 0 || drag.current) return;
    const base = latest.current.picked;
    const on = !base.has(id);
    const y = event.nativeEvent.pageY;
    drag.current = { rows, from, at: from, base, on, y, startY: y, moved: false, area: null, frame: 0 };
    setDragging(true);
    haptic.light();
    latest.current.onPick(pickRange(base, rows, from, from, on));
    areaRef.current?.measure((left, top, width, height, pageX, pageY) => {
      if (drag.current) drag.current.area = { top: pageY, height };
    });
    drag.current.frame = requestAnimationFrame(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tick reads only refs
  }, []);

  return {
    begin,
    area: {
      ref: areaRef,
      collapsable: false,
      onTouchMove: (event) => {
        const d = drag.current;
        if (!d) return;
        d.y = event.nativeEvent.pageY;
        if (Math.abs(d.y - d.startY) > 8) d.moved = true;
        follow();
      },
      onTouchEnd: end,
      onTouchCancel: end,
    },
    list: {
      ref: listRef,
      scrollEnabled: !dragging,
      scrollEventThrottle: 16,
      onScroll: (event) => { if (!drag.current) scroll.y = event.nativeEvent.contentOffset.y; },
      onContentSizeChange: (width, height) => { scroll.content = height; },
    },
  };
}
