import { useRef, useState } from 'react';
import usePhotoTransition from './usePhotoTransition';

const flightOf = (log) => ({ id: log.id, uri: log.photo, radii: {} });

// The diary opened from a list of FeedPosts, and its photo flight.
export default function useFeedDetail() {
  const [viewing, setViewing] = useState(null);
  const transition = usePhotoTransition({ onClosed: () => setViewing(null) });
  // Only a post showing its first photo can fly: that is the one the detail starts on.
  const flies = useRef(false);
  return {
    viewing,
    transition,
    open: (log, page) => {
      flies.current = !!log.photo && page === 0;
      transition.open(flies.current ? flightOf(log) : { id: log.id }, () => setViewing(log));
    },
    close: () => transition.close(flies.current ? flightOf(viewing) : null),
    // Without the animation, when the diary itself is gone from the list.
    dismiss: () => setViewing(null),
  };
}
