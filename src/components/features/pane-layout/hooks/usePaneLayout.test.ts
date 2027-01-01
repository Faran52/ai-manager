import { act, renderHook } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  test,
} from 'vitest';

import {
  messageNavigatorOpenStorageKey,
  projectsDrawerStorageKey,
  projectsPaneStorageKey,
  sessionsListStorageKey,
} from '@config/storageKeys';

import { resizeWindow } from '@mocks/windowSize';

import { PANE_WIDTHS, type PaneId } from '../utils/fitPanesUtils';

import { type PaneLayout, usePaneLayout } from './usePaneLayout';

interface Hook {
  readonly shown: () => string;
  readonly layout: () => PaneLayout;
}

const PANES: readonly PaneId[] = [
  'projects',
  'sessions',
  'details',
];

const mount = (chatOpen = true): Hook => {
  const { result } = renderHook(() => {
    return usePaneLayout({
      showsChats: true,
      chatOpen,
    });
  });

  const hook: Hook = {
    layout: () => {
      return result.current;
    },
    shown: () => {
      return PANES
        .filter((id) => {
          return result.current[id].open;
        })
        .join(' ');
    },
  };
  return hook;
};

const resize = (width: number): void => {
  act(() => {
    resizeWindow(width);
  });
};

afterEach(() => {
  localStorage.clear();
});

describe('usePaneLayout', () => {
  test('starts from the stored widths and open flags, clamped to range', () => {
    localStorage.setItem(projectsPaneStorageKey, '999');
    localStorage.setItem(projectsDrawerStorageKey, 'false');

    const { layout, shown } = mount();

    const { width } = layout().projects;
    expect(width).toBe(PANE_WIDTHS.projects.max);
    const panes = shown();
    expect(panes).toBe('sessions');
  });

  test('falls back when nothing usable is stored', () => {
    localStorage.setItem(projectsPaneStorageKey, 'garbage');

    const { width } = mount().layout().projects;
    expect(width).toBe(PANE_WIDTHS.projects.fallback);
  });

  test('takes a new width and remembers the result', () => {
    const { layout } = mount();

    act(() => {
      layout().projects.onResize(PANE_WIDTHS.projects.min);
      layout().sessions.onResize(340);
      layout().sessions.onClose();
    });

    const { projects, sessions } = layout();
    expect(projects.width).toBe(PANE_WIDTHS.projects.min);
    expect(sessions.width).toBe(340);
    const stored = localStorage.getItem(projectsPaneStorageKey);
    expect(stored).toBe(String(PANE_WIDTHS.projects.min));
    const secondStored = localStorage.getItem(sessionsListStorageKey);
    expect(secondStored).toBe('false');
  });
});

describe('usePaneLayout in a narrow window', () => {
  test('starts with what fits, and keeps what is stored', () => {
    localStorage.setItem(messageNavigatorOpenStorageKey, 'true');
    resizeWindow(960);

    const { shown } = mount();

    const narrow = shown();
    expect(narrow).toBe('sessions');
    const storedDetails = localStorage.getItem(messageNavigatorOpenStorageKey);
    expect(storedDetails).toBe('true');
    const storedProjects = localStorage.getItem(projectsDrawerStorageKey);
    expect(storedProjects).toBe('true');

    resize(1440);

    const wide = shown();
    expect(wide).toBe('projects sessions details');
  });

  test('lets the pane opened by hand last win, and gives its room back on closing', () => {
    resizeWindow(960);
    const { layout, shown } = mount();

    act(() => {
      layout().details.onOpen();
    });

    const withDetails = shown();
    expect(withDetails).toBe('details');

    act(() => {
      layout().projects.onOpen();
    });

    const withProjects = shown();
    expect(withProjects).toBe('projects');

    act(() => {
      layout().projects.onClose();
    });

    const closed = shown();
    expect(closed).toBe('sessions');
  });

  test('keeps the pane opened by hand when another one is closed', () => {
    resizeWindow(1100);
    const { layout, shown } = mount();

    act(() => {
      layout().details.onOpen();
    });

    const opened = shown();
    expect(opened).toBe('sessions details');

    act(() => {
      layout().sessions.onClose();
    });

    const closed = shown();
    expect(closed).toBe('projects details');
  });

  test('goes back to the usual order once there was room for everything', () => {
    resizeWindow(960);
    const { layout, shown } = mount();

    act(() => {
      layout().details.onOpen();
    });

    resize(1440);
    resize(960);

    const panes = shown();
    expect(panes).toBe('sessions');
  });

  test('keeps no room for the details while no chat is open', () => {
    resizeWindow(960);
    const { layout, shown } = mount(false);

    act(() => {
      layout().details.onOpen();
    });

    const panes = shown();
    expect(panes).toBe('sessions');
  });
});
