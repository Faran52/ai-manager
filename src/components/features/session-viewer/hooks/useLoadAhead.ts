import { useEffect } from 'react';

import { LOAD_AHEAD_MARGIN } from '../constants';

/*
 * Loads the next page as the end of the loaded rows nears, while there is one to load.
 * A null root means the viewport, right for the render before the ref lands.
 */
export const useLoadAhead = (
  endMarker: Element | null,
  scrollElement: Element | null,
  loadMore: (() => void)
    | undefined,
): void => {
  useEffect(() => {
    if (endMarker == null || loadMore == null) {
      return undefined;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting === true) {
        loadMore();
      }
    }, {
      root: scrollElement,
      rootMargin: LOAD_AHEAD_MARGIN,
    });

    observer.observe(endMarker);

    return () => {
      observer.disconnect();
    };
  }, [
    endMarker,
    loadMore,
    scrollElement,
  ]);
};
