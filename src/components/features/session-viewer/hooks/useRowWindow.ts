import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  elementScroll,
  observeElementOffset,
  observeElementRect,
  type VirtualItem,
  Virtualizer,
  type VirtualizerOptions,
} from '@tanstack/react-virtual';

type RowVirtualizer = Virtualizer<HTMLDivElement, HTMLDivElement>;

type RowWindowOptions = Pick<
  VirtualizerOptions<HTMLDivElement, HTMLDivElement>,
  'count'
  | 'estimateSize'
  | 'getItemKey'
  | 'getScrollElement'
  | 'overscan'
  | 'scrollMargin'
>;

interface RowSnapshot {
  readonly items: readonly VirtualItem[];
  readonly totalSize: number;
}

interface RowStore {
  readonly virtualizer: RowVirtualizer;
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => RowSnapshot;
  readonly update: (options: RowWindowOptions) => void;
}

export interface RowWindow extends RowSnapshot {
  readonly measureElement: RowVirtualizer['measureElement'];
  readonly scrollToIndex: RowVirtualizer['scrollToIndex'];
}

const observers = {
  observeElementRect,
  observeElementOffset,
  scrollToFn: elementScroll,
};

const isSameWindow = (before: RowSnapshot, after: RowSnapshot): boolean => {
  return before.totalSize === after.totalSize
    && before.items.length === after.items.length
    && before.items
      .every((item, at) => {
        const other = after.items[at];

        return item.key === other?.key && item.start === other.start && item.size === other.size;
      });
};

const createRowStore = (options: RowWindowOptions): RowStore => {
  const listeners = new Set<() => void>();
  let snapshot: RowSnapshot = {
    items: [],
    totalSize: 0,
  };
  const virtualizer = new Virtualizer<HTMLDivElement, HTMLDivElement>({
    ...observers,
    ...options,
  });

  const publish = (): void => {
    const next: RowSnapshot = {
      items: virtualizer.getVirtualItems(),
      totalSize: virtualizer.getTotalSize(),
    };

    if (isSameWindow(snapshot, next)) {
      return;
    }

    snapshot = next;

    for (const listener of listeners) {
      listener();
    }
  };

  const store: RowStore = {
    virtualizer,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => {
      return snapshot;
    },
    update: (latest) => {
      virtualizer.setOptions({
        ...observers,
        ...latest,
        onChange: publish,
      });

      virtualizer._willUpdate();
      publish();
    },
  };

  return store;
};

// Hands React plain values: a virtualizer's own getters change what they return without changing identity.
export const useRowWindow = (options: RowWindowOptions): RowWindow => {
  const [store] = useState(() => {
    return createRowStore(options);
  });
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  useLayoutEffect(() => {
    return store.virtualizer._didMount();
  }, [store]);

  useLayoutEffect(() => {
    store.update(options);
  });

  const rowWindow: RowWindow = {
    ...snapshot,
    measureElement: store.virtualizer.measureElement,
    scrollToIndex: store.virtualizer.scrollToIndex,
  };

  return rowWindow;
};
