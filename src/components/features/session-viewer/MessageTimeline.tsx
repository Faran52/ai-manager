import {
  type FC,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import { motion } from 'motion/react';

import { cn } from '@utils/cnUtils';

import { fadeTransition, useReducedMotion } from '@ui/index';

import { OVERSCAN } from './constants';
import { useRowWindow } from './hooks/useRowWindow';
import { FloatingDate, TimelineRowBody } from './partials';
import { defaultMessageFilters, type MessageFilters } from './utils/messageFilterUtils';
import { estimateRow } from './utils/rowEstimateUtils';
import {
  buildTimelineModel,
  dayAtRow,
  placeRows,
  rowIndexForTimestamp,
  rowKeyAt,
} from './utils/timelineUtils';

import type { AgentId } from '@config/agents';
import type { HistoryEntry } from '@services/history/historyService';

export interface MessageTimelineProps {
  readonly entries: readonly HistoryEntry[];
  // The session's agent, so each assistant turn's mark carries its hue.
  readonly agent: AgentId;
  readonly profile?: string | undefined;
  readonly filters?: MessageFilters;
  readonly scrollElement?: HTMLDivElement | null;
  readonly highlightTimestamp?: string | undefined;
  readonly navigation?: TimelineNavigation | null;
  readonly nowMs?: number;
}

export interface TimelineNavigation {
  readonly index: number;
}

const styles = stylex.create({
  timeline: {
    position: 'relative',
  },
  list: {
    position: 'relative',
    width: '100%',
  },
  tall: (height: string) => ({
    height,
  }),
});

const DEFAULT_FILTERS = defaultMessageFilters();

export const MessageTimeline: FC<MessageTimelineProps> = ({
  entries,
  agent,
  profile,
  filters = DEFAULT_FILTERS,
  scrollElement,
  highlightTimestamp,
  navigation,
  nowMs: nowMsProp,
}) => {
  const ownScrollRef = useRef<HTMLDivElement>(null);
  const scrolledForRef = useRef<string | null>(null);
  const reduceMotion = useReducedMotion();

  // Frozen on mount so the day labels do not shift while the timeline is open.
  const [mountedNowMs] = useState(() => {
    return Date.now();
  });
  const nowMs = nowMsProp ?? mountedNowMs;

  const model = useMemo(() => {
    return buildTimelineModel(entries, filters);
  }, [entries, filters]);

  /*
   * The offset of whatever the viewer draws above the list. State, not a ref:
   * the virtualizer reads it during render, and a ref written after layout
   * notifies nobody, so rows sat short by the header until some later render
   * picked it up, mid-scroll. Measured once, since nothing above the list moves.
   */
  const [scrollMargin, setScrollMargin] = useState(0);

  const attachList = useCallback((node: HTMLDivElement | null): void => {
    if (node != null) {
      setScrollMargin(node.offsetTop);
    }
  }, []);

  const {
    items,
    totalSize,
    measureElement,
    scrollToIndex,
  } = useRowWindow({
    count: model.rows.length,
    getScrollElement: () => {
      return scrollElement ?? ownScrollRef.current;
    },
    estimateSize: (index) => {
      return estimateRow(model.rows[index]);
    },
    getItemKey: (index) => {
      return rowKeyAt(model.rows, index);
    },
    overscan: OVERSCAN,
    scrollMargin,
  });

  // Search hands us a timestamp, not a position, and the target row may not be
  // mounted, so the jump goes through the virtualizer rather than the DOM.
  useEffect(() => {
    if (highlightTimestamp == null || scrolledForRef.current === highlightTimestamp) {
      return;
    }

    const index = rowIndexForTimestamp(model.rows, highlightTimestamp);

    if (index < 0) {
      return;
    }

    scrollToIndex(index, { align: 'center' });
    scrolledForRef.current = highlightTimestamp;
  }, [
    highlightTimestamp,
    model.rows,
    scrollToIndex,
  ]);

  /**
   * A click in the navigator is a deliberate jump the reader is following with
   * their eyes, so it glides to the row rather than teleporting to it. Search,
   * which lands on a row the reader has not seen, still snaps (above).
   */
  useEffect(() => {
    if (navigation != null) {
      scrollToIndex(navigation.index, {
        align: 'center',
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    }
  }, [
    navigation,
    reduceMotion,
    scrollToIndex,
  ]);

  const firstVisible = items[0];
  // A separator on screen already names the day; the pill is for when it is not.
  const floatingDay = firstVisible == null || model.rows[firstVisible.index]?.kind === 'date'
    ? 0
    : dayAtRow(model.rows, firstVisible.index);

  const initial = { opacity: 0 };
  const animate = { opacity: 1 };
  const tall = styles.tall(`${String(totalSize)}px`);
  return (
    <motion.div
      ref={ownScrollRef}
      {...stylex.props(styles.timeline)}
      data-message-timeline
      initial={initial}
      animate={animate}
      transition={fadeTransition}
    >
      <FloatingDate timestampMs={floatingDay} nowMs={nowMs} />
      <div
        ref={attachList}
        {...stylex.props(styles.list, tall)}
      >
        {placeRows(model.rows, items)
          .map(({
            item,
            row,
            next,
          }) => {
            // A continued turn sits tight against the one it extends, at both ends:
            // its own top, and the bottom of the row above it.
            const openTight = row.kind === 'entry' && row.continues;
            const closeTight = next?.kind === 'entry' && next.continues;

            const rowStyle = { transform: `translateY(${String(item.start - scrollMargin)}px)` };
            return (
              <div
                key={item.key}
                ref={measureElement}
                data-index={item.index}
                className={cn(
                  'absolute top-0 left-0 w-full transition-opacity',
                  openTight ? 'pt-1.5' : 'pt-3.5',
                  closeTight ? 'pb-1.5' : 'pb-3.5',
                  row.kind === 'entry' && row.dimmed && 'opacity-60',
                )}
                style={rowStyle}
              >
                <TimelineRowBody
                  row={row}
                  pairs={model.pairs}
                  orphans={model.orphans}
                  filters={filters}
                  nowMs={nowMs}
                  agent={agent}
                  profile={profile}
                />
              </div>
            );
          })}
      </div>
    </motion.div>
  );
};
