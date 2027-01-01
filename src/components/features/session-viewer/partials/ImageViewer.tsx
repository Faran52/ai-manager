import {
  type FC,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import {
  fonts,
  radii,
  textSizes,
} from '@styles/tokens.stylex';

import { PERCENT } from '@lib/utils/formatUtils';

import {
  CloseIcon,
  ExpandIcon,
  fadeTransition,
  MinusIcon,
  PlusIcon,
} from '@ui/index';

export interface ImageViewerProps {
  readonly src: string;
  readonly onClose: () => void;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface PanStart extends Point {
  readonly pointerX: number;
  readonly pointerY: number;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.5;

const styles = stylex.create({
  viewer: {
    inset: 0,
    overflow: 'hidden',
    backdropFilter: 'blur(12px)',
    backgroundColor: 'color-mix(in oklab, black 90%, transparent)',
    outlineStyle: 'none',
    position: 'fixed',
    zIndex: 70,
  },
  backdrop: {
    inset: 0,
    cursor: 'default',
    position: 'absolute',
  },
  surface: {
    inset: 0,
    overflow: 'hidden',
    padding: '3rem',
    placeItems: 'center',
    cursor: {
      'default': null,
      ':is([data-pan="ready"])': 'grab',
      ':is([data-pan="moving"])': 'grabbing',
    },
    display: 'grid',
    position: 'absolute',
    touchAction: 'none',
    userSelect: 'none',
    zIndex: 10,
  },
  picture: {
    borderRadius: radii.md,
    boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
    maxHeight: '100%',
    maxWidth: '100%',
    objectFit: 'contain',
    transform: 'var(--picture-transform)',
    willChange: 'transform',
  },
  toolbar: {
    padding: '0.25rem',
    borderColor: 'color-mix(in oklab, currentcolor 10%, transparent)',
    borderRadius: radii.lg,
    borderStyle: 'solid',
    borderWidth: '1px',
    gap: '0.25rem',
    alignItems: 'center',
    backdropFilter: 'blur(12px)',
    backgroundColor: 'color-mix(in oklab, black 55%, transparent)',
    boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
    color: 'white',
    display: 'flex',
    insetInlineEnd: '1rem',
    position: 'absolute',
    top: '1rem',
    zIndex: 20,
  },
  control: {
    borderRadius: radii.md,
    backgroundColor: {
      'default': null,
      ':hover': {
        'default': null,
        '@media (hover: hover)': 'color-mix(in oklab, currentcolor 10%, transparent)',
      },
    },
    opacity: {
      'default': null,
      ':disabled': 0.35,
    },
    height: '2rem',
  },
  square: {
    placeItems: 'center',
    display: 'grid',
    width: '2rem',
  },
  level: {
    gap: '0.25rem',
    paddingInline: '0.5rem',
    alignItems: 'center',
    display: 'flex',
    fontFamily: fonts.mono,
    fontSize: '0.75rem',
    justifyContent: 'center',
    lineHeight: '1rem',
    minWidth: '3.5rem',
  },
  icon: {
    height: '1rem',
    width: '1rem',
  },
  levelIcon: {
    height: '0.875rem',
    width: '0.875rem',
  },
  separator: {
    marginInline: '0.25rem',
    backgroundColor: 'color-mix(in oklab, currentcolor 15%, transparent)',
    height: '1rem',
    width: '1px',
  },
  hint: {
    borderRadius: radii.md,
    paddingBlock: '0.375rem',
    paddingInline: '0.75rem',
    backgroundColor: 'color-mix(in oklab, black 45%, transparent)',
    bottom: '1rem',
    color: 'color-mix(in oklab, white 55%, transparent)',
    fontFamily: fonts.mono,
    fontSize: textSizes.figure,
    insetInline: '1rem',
    letterSpacing: '0.025em',
    marginInline: 'auto',
    position: 'absolute',
    textAlign: 'center',
    width: 'fit-content',
    zIndex: 20,
  },
});

const boundedZoom = (value: number): number => {
  const largest = Math.max(MIN_ZOOM, value);
  return Math.min(MAX_ZOOM, largest);
};

export const ImageViewer: FC<ImageViewerProps> = ({ src, onClose }) => {
  const { t } = useTranslation('common');
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState<Point>({
    x: 0,
    y: 0,
  });
  const [dragging, setDragging] = useState(false);
  const panStartRef = useRef<PanStart>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const resetView = (): void => {
    setZoom(MIN_ZOOM);

    setOffset({
      x: 0,
      y: 0,
    });
  };

  const changeZoom = (change: number): void => {
    setZoom((current) => {
      const next = boundedZoom(current + change);

      if (next === MIN_ZOOM) {
        setOffset({
          x: 0,
          y: 0,
        });
      }

      return next;
    });
  };

  useEffect(() => {
    dialogRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      else if (event.key === '+' || event.key === '=') {
        changeZoom(ZOOM_STEP);
      }
      else if (event.key === '-') {
        changeZoom(-ZOOM_STEP);
      }
      else if (event.key === '0') {
        resetView();
      }
    };

    // On document, so a listener on window, however old, sees the Escape as handled.
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const startPan = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (zoom === MIN_ZOOM) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    panStartRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      x: offset.x,
      y: offset.y,
    };

    setDragging(true);
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const start = panStartRef.current;

    if (start == null) {
      return;
    }

    setOffset({
      x: start.x + event.clientX - start.pointerX,
      y: start.y + event.clientY - start.pointerY,
    });
  };

  const stopPan = (): void => {
    panStartRef.current = null;
    setDragging(false);
  };

  const zoomWithWheel = (event: ReactWheelEvent<HTMLDivElement>): void => {
    event.preventDefault();
    changeZoom(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  };

  const panState = dragging ? 'moving' : 'ready';
  const initial = { opacity: 0 };
  const animate = { opacity: 1 };
  const exit = { opacity: 0 };
  const placement = {
    'display': 'grid',
    'width': '100%',
    'height': '100%',
    'placeItems': 'center',
    '--picture-transform': `translate(${String(offset.x)}px, ${String(offset.y)}px) scale(${String(zoom)})`,
  };
  const rounded = Math.round(zoom * PERCENT);
  return createPortal(
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={t('imageViewer')}
      tabIndex={-1}
      initial={initial}
      animate={animate}
      exit={exit}
      transition={fadeTransition}
      {...stylex.props(styles.viewer)}
      data-image-viewer
    >
      <button
        type="button"
        aria-label={t('closeImageViewer')}
        onClick={onClose}
        {...stylex.props(styles.backdrop)}
      />
      <div
        role="presentation"
        onPointerDown={startPan}
        onPointerMove={movePan}
        onPointerUp={stopPan}
        onPointerCancel={stopPan}
        onWheel={zoomWithWheel}
        onDoubleClick={() => {
          if (zoom === MIN_ZOOM) {
            changeZoom(1);
          }
          else {
            resetView();
          }
        }}
        data-pan={zoom > MIN_ZOOM ? panState : undefined}
        {...stylex.props(styles.surface)}
      >
        <div style={placement}>
          <img
            src={src}
            alt={t('imageViewer')}
            draggable={false}
            {...stylex.props(styles.picture)}
          />
        </div>
      </div>
      <div {...stylex.props(styles.toolbar)}>
        <button
          type="button"
          onClick={() => {
            changeZoom(-ZOOM_STEP);
          }}
          disabled={zoom === MIN_ZOOM}
          aria-label={t('zoomOut')}
          title={t('zoomOut')}
          {...stylex.props(styles.control, styles.square)}
        >
          <MinusIcon {...stylex.props(styles.icon)} />
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label={t('resetZoom')}
          title={t('resetZoom')}
          {...stylex.props(styles.control, styles.level)}
        >
          <ExpandIcon {...stylex.props(styles.levelIcon)} />
          {`${String(rounded)}%`}
        </button>
        <button
          type="button"
          onClick={() => {
            changeZoom(ZOOM_STEP);
          }}
          disabled={zoom === MAX_ZOOM}
          aria-label={t('zoomIn')}
          title={t('zoomIn')}
          {...stylex.props(styles.control, styles.square)}
        >
          <PlusIcon {...stylex.props(styles.icon)} />
        </button>
        <span {...stylex.props(styles.separator)} />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('closeImageViewer')}
          title={t('closeImageViewer')}
          {...stylex.props(styles.control, styles.square)}
        >
          <CloseIcon {...stylex.props(styles.icon)} />
        </button>
      </div>
      <p {...stylex.props(styles.hint)}>
        {t('imageViewerHint')}
      </p>
    </motion.div>,
    document.body,
  );
};
