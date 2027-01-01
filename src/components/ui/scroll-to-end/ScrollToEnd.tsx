import {
  type FC,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useTranslation } from 'react-i18next';

import { Spinner } from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import { scrollDockStorageKey } from '@config/storageKeys';
import { colors, radii } from '@styles/tokens.stylex';

import { hasNumber, isObject } from '@lib/utils/jsonUtils';

import {
  DOCK_SIZE_PX,
  DRAG_SLOP_PX,
  SCROLL_END_MARGIN_PX,
  SETTLE_MS,
} from '../constants';
import { ArrowDownIcon } from '../icons';

export interface ScrollToEndProps {
  readonly scrollElement: HTMLElement | null;
  // More to page in, so the end of the box is not the end of it.
  readonly hasMore?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly onLoadRest?: (() => void)
    | undefined;
  // So two surfaces do not share one parking spot.
  readonly dockKey?: string | undefined;
}

interface Dock {
  readonly x: number;
  readonly y: number;
}

const DEFAULT_DOCK: Dock = {
  x: 24,
  y: 24,
};

const styles = stylex.create({
  button: {
    position: 'absolute',
    zIndex: 20,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.border,
    borderRadius: radii.md,
    borderStyle: 'solid',
    borderWidth: '1px',
    width: '2.25rem',
    height: '2.25rem',
    color: {
      'default': colors.mutedForeground,
      ':hover': {
        'default': null,
        '@media (hover: hover)': colors.foreground,
      },
    },
    backgroundColor: `color-mix(in oklab, ${colors.card} 90%, transparent)`,
    boxShadow: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    backdropFilter: 'blur(8px)',
    cursor: 'grab',
    touchAction: 'none',
  },
  dragging: {
    cursor: 'grabbing',
  },
  docked: (right: string, bottom: string) => ({
    right,
    bottom,
  }),
  icon: {
    width: '1rem',
    height: '1rem',
  },
});

const isDock = (value: unknown): value is Dock => {
  return isObject(value) && hasNumber(value, 'x') && hasNumber(value, 'y');
};

const storedDock = (key: string): Dock => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '');

    if (isDock(raw)) {
      return raw;
    }
  }
  catch {
    // Nothing stored, or an older shape.
  }

  return DEFAULT_DOCK;
};

const clamp = (value: number, limit: number): number => {
  const largest = Math.max(value, 0);
  const limitLargest = Math.max(limit, 0);
  return Math.min(largest, limitLargest);
};

// Offsets are from the bottom right, so it keeps its corner as the box resizes.
export const ScrollToEnd: FC<ScrollToEndProps> = ({
  scrollElement,
  hasMore = false,
  loading = false,
  onLoadRest,
  dockKey = scrollDockStorageKey,
}) => {
  const { t } = useTranslation('common');
  const [dock, setDock] = useState(() => {
    return storedDock(dockKey);
  });
  const [dragging, setDragging] = useState(false);
  const movedRef = useRef(0);
  const draggingRef = useRef(false);
  const wasLoadingRef = useRef(false);

  // Scrolling and growing both move the end; only one is an event.
  const subscribe = useCallback((notify: () => void): (() => void) => {
    if (scrollElement == null) {
      return () => {
        return undefined;
      };
    }

    const observer = new ResizeObserver(notify);

    scrollElement.addEventListener('scroll', notify, { passive: true });
    observer.observe(scrollElement);

    // The box keeps its size; the content inside it is what grows.
    if (scrollElement.firstElementChild != null) {
      observer.observe(scrollElement.firstElementChild);
    }

    return () => {
      scrollElement.removeEventListener('scroll', notify);
      observer.disconnect();
    };
  }, [scrollElement]);

  const atEnd = useSyncExternalStore(subscribe, () => {
    if (scrollElement == null) {
      return true;
    }

    return scrollElement.scrollHeight - scrollElement.scrollTop
      - scrollElement.clientHeight <= SCROLL_END_MARGIN_PX;
  });

  useEffect(() => {
    localStorage.setItem(dockKey, JSON.stringify(dock));
  }, [dock, dockKey]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
    movedRef.current = 0;
    draggingRef.current = true;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }, []);

  const onPointerMove = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
    if (!draggingRef.current) {
      return;
    }

    movedRef.current += Math.abs(event.movementX) + Math.abs(event.movementY);

    setDock((current) => {
      const bounds = scrollElement?.getBoundingClientRect();

      const value = {
        x: clamp(current.x - event.movementX, (bounds?.width ?? 0) - DOCK_SIZE_PX),
        y: clamp(current.y - event.movementY, (bounds?.height ?? 0) - DOCK_SIZE_PX),
      };
      return value;
    });
  }, [scrollElement]);

  const onPointerUp = useCallback((event: PointerEvent<HTMLButtonElement>): void => {
    event.currentTarget.releasePointerCapture(event.pointerId);
    draggingRef.current = false;
    setDragging(false);
  }, []);

  // Content grows as it measures, so the end keeps moving.
  const toEnd = useCallback((): void => {
    const content = scrollElement?.firstElementChild;

    if (scrollElement == null || content == null) {
      return;
    }

    // Never smooth: animating across a virtualized list mounts every row on
    // the way and hangs the renderer.
    const pin = (): void => {
      scrollElement.scrollTo({
        top: scrollElement.scrollHeight,
        behavior: 'auto',
      });
    };

    const observer = new ResizeObserver(pin);

    pin();
    observer.observe(content);

    setTimeout(() => {
      observer.disconnect();
    }, SETTLE_MS);
  }, [scrollElement]);

  useEffect(() => {
    if (wasLoadingRef.current && !loading) {
      toEnd();
    }

    wasLoadingRef.current = loading;
  }, [loading, toEnd]);

  // A drag ending over the button is still a click, so the slop decides.
  const onClick = useCallback((): void => {
    if (movedRef.current > DRAG_SLOP_PX) {
      return;
    }

    if (hasMore && onLoadRest != null) {
      onLoadRest();

      return;
    }

    toEnd();
  }, [
    hasMore,
    onLoadRest,
    toEnd,
  ]);

  if (atEnd && !dragging && !hasMore) {
    return null;
  }

  const docked = styles.docked(`${String(dock.x)}px`, `${String(dock.y)}px`);

  return (
    <button
      type="button"
      aria-label={t('scrollToEnd')}
      title={t('scrollToEnd')}
      data-scroll-to-end
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onClick={onClick}
      {...stylex.props(
        styles.button,
        dragging && styles.dragging,
        docked,
      )}
    >
      {loading
        ? <Spinner size="sm" label={t('loading', { ns: 'common' })} />
        : (
            <ArrowDownIcon {...stylex.props(styles.icon)} />
          )}
    </button>
  );
};
