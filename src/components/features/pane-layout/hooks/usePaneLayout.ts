import { useEffect, useState } from 'react';

import {
  messageNavigatorOpenStorageKey,
  messageNavigatorWidthStorageKey,
  projectsDrawerStorageKey,
  projectsPaneStorageKey,
  sessionsListStorageKey,
  sidebarWidthStorageKey,
} from '@config/storageKeys';

import { storedWidth } from '@ui/index';

import {
  chatMinimum,
  fitPanes,
  hasRoomForAll,
  PANE_WIDTHS,
  type PaneId,
  type WantedPane,
  type WantedPanes,
} from '../utils/fitPanesUtils';

import { useWindowSize } from './useWindowSize';

export interface PaneState {
  // What is on screen, which a narrow window can make less than the user wants.
  readonly open: boolean;
  readonly width: number;
  readonly maxWidth: number;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly onResize: (width: number) => void;
}

export interface PaneLayout extends Readonly<Record<PaneId, PaneState>> {
  readonly chatMinWidth: number;
}

export interface PaneLayoutOptions {
  // The chat list and the chat are on screen, so the other panes leave them room.
  readonly showsChats: boolean;
  // A chat is open, so there is something for the details pane to sit beside.
  readonly chatOpen: boolean;
}

const readWanted = (): WantedPanes => {
  const wanted: WantedPanes = {
    projects: {
      open: localStorage.getItem(projectsDrawerStorageKey) !== 'false',
      width: storedWidth(projectsPaneStorageKey, PANE_WIDTHS.projects),
    },
    sessions: {
      open: localStorage.getItem(sessionsListStorageKey) !== 'false',
      width: storedWidth(sidebarWidthStorageKey, PANE_WIDTHS.sessions),
    },
    details: {
      open: localStorage.getItem(messageNavigatorOpenStorageKey) === 'true',
      width: storedWidth(messageNavigatorWidthStorageKey, PANE_WIDTHS.details),
    },
  };
  return wanted;
};

/*
 * The panes beside the chat. What the user opened and sized is remembered across
 * launches; what is shown of it follows from the window's width on every render.
 */
export const usePaneLayout = ({ showsChats, chatOpen }: PaneLayoutOptions): PaneLayout => {
  const [wanted, setWanted] = useState(readWanted);
  const [held, setHeld] = useState<PaneId | null>(null);
  const { width: windowWidth, rem } = useWindowSize();

  // With room for everything, the next shortage starts from the usual order again.
  if (held != null && hasRoomForAll(windowWidth, rem, wanted)) {
    setHeld(null);
  }

  useEffect(() => {
    localStorage.setItem(projectsDrawerStorageKey, String(wanted.projects.open));
    localStorage.setItem(projectsPaneStorageKey, String(wanted.projects.width));
    localStorage.setItem(sessionsListStorageKey, String(wanted.sessions.open));
    localStorage.setItem(sidebarWidthStorageKey, String(wanted.sessions.width));
    localStorage.setItem(messageNavigatorOpenStorageKey, String(wanted.details.open));
    localStorage.setItem(messageNavigatorWidthStorageKey, String(wanted.details.width));
  }, [wanted]);

  const present: WantedPanes = {
    ...wanted,
    details: {
      ...wanted.details,
      open: wanted.details.open && chatOpen,
    },
  };
  const { panes, chat } = fitPanes({
    windowWidth,
    rem,
    wanted: present,
    held,
  });

  const change = (id: PaneId, next: Partial<WantedPane>): void => {
    setWanted((current) => {
      const changed = {
        ...current,
        [id]: {
          ...current[id],
          ...next,
        },
      };
      return changed;
    });
  };

  const paneState = (id: PaneId): PaneState => {
    const shown = showsChats
      ? panes[id]
      : {
          ...wanted[id],
          max: PANE_WIDTHS[id].max,
        };
    const state: PaneState = {
      open: shown.open,
      width: shown.width,
      maxWidth: shown.max,
      onOpen: () => {
        change(id, { open: true });
        setHeld(id);
      },
      onClose: () => {
        change(id, { open: false });

        setHeld((current) => {
          return current === id ? null : current;
        });
      },
      onResize: (width) => {
        change(id, { width });
      },
    };
    return state;
  };

  const minimum = chatMinimum(rem);

  const paneLayout: PaneLayout = {
    projects: paneState('projects'),
    sessions: paneState('sessions'),
    details: paneState('details'),
    chatMinWidth: Math.min(minimum, chat),
  };
  return paneLayout;
};
