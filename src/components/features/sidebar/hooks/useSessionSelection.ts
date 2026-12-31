import {
  useEffect,
  useMemo,
  useState,
} from 'react';

import { difference, uniq } from 'es-toolkit';

import type { SessionSummary } from '@services/history/historyService';
import type { SessionRow } from '../utils/sessionThreadUtils';

export type TickState = boolean | 'mixed';

export interface SessionSelection {
  readonly active: boolean;
  // Only what is on screen: a row the filter hides is never acted on.
  readonly selectedSessions: readonly SessionSummary[];
  readonly visibleSessions: readonly SessionSummary[];
  readonly stateOf: (sessions: readonly SessionSummary[]) => TickState;
  readonly enter: () => void;
  readonly exit: () => void;
  // Picks what a row or a group stands for, or lets it go if all of it is picked.
  readonly toggle: (sessions: readonly SessionSummary[]) => void;
  // Picks every row from the last one touched to this one.
  readonly extendTo: (row: SessionRow, rows: readonly SessionRow[]) => void;
}

const pathsOf = (sessions: readonly SessionSummary[]): readonly string[] => {
  return sessions
    .map((session) => {
      return session.filePath;
    });
};

/*
 * Selection mode over the session list, with Escape to leave it. `paused` holds
 * Escape back while a dialog above the list owns that key.
 */
export const useSessionSelection = (
  visibleSessions: readonly SessionSummary[],
  openFilePath: string | null,
  paused: boolean,
): SessionSelection => {
  const [active, setActive] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<readonly string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);

  const selectedSessions = useMemo(() => {
    return visibleSessions
      .filter((session) => {
        return selectedPaths.includes(session.filePath);
      });
  }, [selectedPaths, visibleSessions]);

  const stateOf = (sessions: readonly SessionSummary[]): TickState => {
    const picked = sessions
      .filter((session) => {
        return selectedPaths.includes(session.filePath);
      });

    const all = picked.length > 0 && picked.length === sessions.length;
    const some: TickState = picked.length > 0 ? 'mixed' : false;
    const state: TickState = all || some;

    return state;
  };

  const exit = (): void => {
    setActive(false);
    setSelectedPaths([]);
    setAnchor(null);
  };

  const toggle = (sessions: readonly SessionSummary[]): void => {
    const paths = pathsOf(sessions);
    const touched = paths[0] ?? null;
    const release = stateOf(sessions) === true;

    setActive(true);
    setAnchor(touched);

    setSelectedPaths((current) => {
      const others = difference(current, paths);

      const joined = [...others, ...paths];

      return release ? others : joined;
    });
  };

  const extendTo = (row: SessionRow, rows: readonly SessionRow[]): void => {
    const from = anchor ?? openFilePath;
    const start = rows
      .findIndex((candidate) => {
        return candidate.session.filePath === from;
      });
    const end = rows
      .findIndex((candidate) => {
        return candidate.session.filePath === row.session.filePath;
      });
    const [first, last] = start === -1 ? [end, end] : [Math.min(start, end), Math.max(start, end)];
    const reached = rows
      .slice(first, last + 1)
      .flatMap((candidate) => {
        return pathsOf(candidate.sessions);
      });

    setActive(true);

    setSelectedPaths((current) => {
      return uniq([...current, ...reached]);
    });
  };

  useEffect(() => {
    if (!active || paused) {
      return undefined;
    }

    const cancel = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setActive(false);
        setSelectedPaths([]);
        setAnchor(null);
      }
    };

    // Capturing, so the Escape that shuts a dialog is over before this one listens.
    window.addEventListener('keydown', cancel, true);

    return () => {
      window.removeEventListener('keydown', cancel, true);
    };
  }, [active, paused]);

  const sessionSelection: SessionSelection = {
    active,
    selectedSessions,
    visibleSessions,
    stateOf,
    enter: () => {
      setActive(true);
    },
    exit,
    toggle,
    extendTo,
  };
  return sessionSelection;
};
