import { useEffect, useState } from 'react';

import { clamp } from 'es-toolkit';

import {
  projectsDrawerStorageKey,
  projectsPaneStorageKey,
  sessionsListStorageKey,
  sidebarWidthStorageKey,
} from '@config/storageKeys';

import { storedWidth, type WidthRange } from '@ui/index';

export interface ColumnLayout {
  readonly open: boolean;
  readonly width: number;
  readonly onOpen: () => void;
  readonly onClose: () => void;
  readonly onResize: (delta: number) => void;
}

export interface PaneLayout {
  readonly projects: ColumnLayout;
  readonly sessions: ColumnLayout;
}

export const PROJECTS_WIDTH: WidthRange = {
  min: 200,
  max: 480,
  fallback: 260,
};

export const SESSIONS_WIDTH: WidthRange = {
  min: 280,
  max: 520,
  fallback: 320,
};

// The width a column folds to: its strip of marks, w-14 in the tailwind scale.
export const COLLAPSED_WIDTH = '3.5rem';

/*
 * The two sidebar columns' widths and whether each is folded, remembered
 * across launches. A width never leaves its range, whatever the drag asks.
 */
export const usePaneLayout = (): PaneLayout => {
  const [projectsWidth, setProjectsWidth] = useState(() => {
    return storedWidth(projectsPaneStorageKey, PROJECTS_WIDTH);
  });
  const [sessionsWidth, setSessionsWidth] = useState(() => {
    return storedWidth(sidebarWidthStorageKey, SESSIONS_WIDTH);
  });
  const [projectsOpen, setProjectsOpen] = useState(() => {
    return localStorage.getItem(projectsDrawerStorageKey) !== 'false';
  });
  const [sessionsOpen, setSessionsOpen] = useState(() => {
    return localStorage.getItem(sessionsListStorageKey) !== 'false';
  });

  useEffect(() => {
    localStorage.setItem(projectsPaneStorageKey, String(projectsWidth));
    localStorage.setItem(sidebarWidthStorageKey, String(sessionsWidth));
    localStorage.setItem(projectsDrawerStorageKey, String(projectsOpen));
    localStorage.setItem(sessionsListStorageKey, String(sessionsOpen));
  }, [
    projectsOpen,
    projectsWidth,
    sessionsOpen,
    sessionsWidth,
  ]);

  const paneLayout: PaneLayout = {
    projects: {
      open: projectsOpen,
      width: projectsWidth,
      onOpen: () => {
        setProjectsOpen(true);
      },
      onClose: () => {
        setProjectsOpen(false);
      },
      onResize: (delta) => {
        setProjectsWidth((width) => {
          return clamp(width + delta, PROJECTS_WIDTH.min, PROJECTS_WIDTH.max);
        });
      },
    },
    sessions: {
      open: sessionsOpen,
      width: sessionsWidth,
      onOpen: () => {
        setSessionsOpen(true);
      },
      onClose: () => {
        setSessionsOpen(false);
      },
      onResize: (delta) => {
        setSessionsWidth((width) => {
          return clamp(width + delta, SESSIONS_WIDTH.min, SESSIONS_WIDTH.max);
        });
      },
    },
  };
  return paneLayout;
};
