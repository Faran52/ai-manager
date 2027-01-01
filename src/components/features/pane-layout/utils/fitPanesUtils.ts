import { sumBy } from 'es-toolkit';

import type { WidthRange } from '@ui/index';

export type PaneId = 'projects' | 'sessions' | 'details';

// What the user opened and sized, which is also what is stored.
export interface WantedPane {
  readonly open: boolean;
  readonly width: number;
}

export type WantedPanes = Readonly<Record<PaneId, WantedPane>>;

export interface FittedPane extends WantedPane {
  // As far as its divider may be dragged before the chat falls under its minimum.
  readonly max: number;
}

export interface FittedPanes {
  readonly panes: Readonly<Record<PaneId, FittedPane>>;
  // The width left for the chat.
  readonly chat: number;
}

export interface PaneRoom {
  readonly windowWidth: number;
  // The root font size: the rail, the gaps and the strips grow with it.
  readonly rem: number;
  readonly wanted: WantedPanes;
  // The pane opened by hand last, while there is no room for them all. It gives way last.
  readonly held: PaneId | null;
}

export const PANE_WIDTHS: Readonly<Record<PaneId, WidthRange>> = {
  projects: {
    min: 200,
    max: 480,
    fallback: 260,
  },
  sessions: {
    min: 280,
    max: 520,
    fallback: 320,
  },
  details: {
    min: 220,
    max: 420,
    fallback: 280,
  },
};

// A divider's own width.
export const HANDLE_WIDTH = 9;

const STRIP_REM = 3.5;

// The width a column folds to: its strip of marks.
export const COLLAPSED_WIDTH = `${String(STRIP_REM)}rem`;

// The gap after a folded column.
const SPACER_REM = 0.5625;

// The icon rail, and the padding round the columns.
const CHROME_REM = 4.5;

// The border of the card the chat sits in.
const CHAT_BORDER = 2;

const CHAT_REM = 22.5;

const PANES: readonly PaneId[] = [
  'projects',
  'sessions',
  'details',
];

const GIVING_WAY: readonly PaneId[] = [
  'details',
  'projects',
  'sessions',
];

// The narrowest a chat still reads at, its header's title included.
export const chatMinimum = (rem: number): number => {
  return CHAT_REM * rem;
};

const chatWidth = (windowWidth: number, rem: number, panes: WantedPanes): number => {
  const taken = sumBy(PANES, (id) => {
    const { open, width } = panes[id];

    if (open) {
      return width + HANDLE_WIDTH;
    }

    return id === 'details' ? 0 : (STRIP_REM + SPACER_REM) * rem;
  });

  return windowWidth - CHROME_REM * rem - CHAT_BORDER - taken;
};

export const hasRoomForAll = (windowWidth: number, rem: number, wanted: WantedPanes): boolean => {
  return chatWidth(windowWidth, rem, wanted) >= chatMinimum(rem);
};

/*
 * What is shown of the wanted panes: the details close first, then the projects
 * fold, then the chat list narrows and folds. A held pane only ever narrows.
 */
export const fitPanes = ({
  windowWidth,
  rem,
  wanted,
  held,
}: PaneRoom): FittedPanes => {
  const order = held == null
    ? GIVING_WAY
    : [...GIVING_WAY
        .filter((id) => {
          return id !== held;
        }), held];

  const panes = order
    .reduce((current, id) => {
      const { open, width } = current[id];
      const lacking = chatMinimum(rem) - chatWidth(windowWidth, rem, current);

      if (!open || lacking <= 0) {
        return current;
      }

      const { min } = PANE_WIDTHS[id];
      const narrowed = Math.floor(width - lacking);
      const narrows = id === held || (id === 'sessions' && narrowed >= min);
      const given: WantedPanes = {
        ...current,
        [id]: {
          open: narrows,
          width: narrows ? Math.max(narrowed, min) : width,
        },
      };
      return given;
    }, wanted);

  const chat = chatWidth(windowWidth, rem, panes);
  const spare = Math.max(0, Math.floor(chat - chatMinimum(rem)));

  const withLimit = (id: PaneId): FittedPane => {
    const fitted: FittedPane = {
      ...panes[id],
      max: Math.min(PANE_WIDTHS[id].max, panes[id].width + spare),
    };
    return fitted;
  };

  const fittedPanes: FittedPanes = {
    panes: {
      projects: withLimit('projects'),
      sessions: withLimit('sessions'),
      details: withLimit('details'),
    },
    chat,
  };
  return fittedPanes;
};
