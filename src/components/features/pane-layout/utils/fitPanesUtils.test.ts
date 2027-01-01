import {
  describe,
  expect,
  test,
} from 'vitest';

import {
  chatMinimum,
  fitPanes,
  type FittedPanes,
  hasRoomForAll,
  type PaneId,
  type WantedPanes,
} from './fitPanesUtils';

const REM = 16;

const everything: WantedPanes = {
  projects: {
    open: true,
    width: 260,
  },
  sessions: {
    open: true,
    width: 320,
  },
  details: {
    open: true,
    width: 280,
  },
};

const fit = (windowWidth: number, held: PaneId | null = null, wanted = everything): FittedPanes => {
  return fitPanes({
    windowWidth,
    rem: REM,
    wanted,
    held,
  });
};

const shownAt = (windowWidth: number, held: PaneId | null = null, wanted = everything): string => {
  const { panes } = fit(windowWidth, held, wanted);
  const ids = [
    'projects',
    'sessions',
    'details',
  ] as const;

  return ids
    .filter((id) => {
      return panes[id].open;
    })
    .join(' ');
};

const sized = (id: PaneId, width: number): WantedPanes => {
  const wanted: WantedPanes = {
    ...everything,
    [id]: {
      open: true,
      width,
    },
  };
  return wanted;
};

describe('fitPanes', () => {
  test.each([
    [1600, 'projects sessions details'],
    [1321, 'projects sessions details'],
    [1320, 'projects sessions'],
    [1032, 'projects sessions'],
    [1031, 'sessions'],
    [960, 'sessions'],
  ])('at %i px shows %s when all are wanted', (windowWidth, shown) => {
    const panes = shownAt(windowWidth);
    expect(panes).toBe(shown);
  });

  test('gives the chat its minimum exactly at the edge, and the freed room one pixel below it', () => {
    const atTheEdge = fit(1321);
    expect(atTheEdge.chat).toBe(chatMinimum(REM));
    const below = fit(1320);
    expect(below.chat).toBe(648);
  });

  test('narrows a wide chat list before it folds it', () => {
    const wide = sized('sessions', 520);
    const narrowed = fit(960, null, wide);
    expect(narrowed.panes.sessions.open).toBe(true);
    expect(narrowed.panes.sessions.width).toBe(452);
    expect(narrowed.chat).toBe(chatMinimum(REM));

    const atItsMinimum = fit(788, null, wide);
    expect(atItsMinimum.panes.sessions.width).toBe(280);
    const folded = shownAt(787, null, wide);
    expect(folded).toBe('');
  });

  test.each([
    ['details', 'details'],
    ['projects', 'projects'],
    ['sessions', 'sessions'],
  ] as const)('keeps %s, opened by hand last, at the smallest window', (held, shown) => {
    const panes = shownAt(960, held);
    expect(panes).toBe(shown);
  });

  test('narrows the pane opened by hand once nothing else is left to give way', () => {
    const wide = fit(960, 'details', sized('details', 420));
    expect(wide.panes.details.width).toBe(387);
    expect(wide.chat).toBe(chatMinimum(REM));
  });

  test('leaves the chat what remains where even the smallest panes do not fit', () => {
    const tiny = fit(640, 'details');
    expect(tiny.panes.details.width).toBe(220);
    expect(tiny.chat).toBe(207);
  });

  test('leaves a pane the user closed closed, whatever the room', () => {
    const closed: WantedPanes = {
      ...everything,
      details: {
        open: false,
        width: 280,
      },
    };
    const wide = shownAt(2000, null, closed);
    expect(wide).toBe('projects sessions');
    const narrow = shownAt(1031, null, closed);
    expect(narrow).toBe('sessions');
  });

  test('lets a divider go as far as the chat has room to spare, and never past its own range', () => {
    const exact = fit(1321);
    expect(exact.panes.projects.max).toBe(260);
    expect(exact.panes.details.max).toBe(280);
    const spare = fit(1351);
    expect(spare.panes.projects.max).toBe(290);
    const wide = fit(2400);
    expect(wide.panes.projects.max).toBe(480);
  });

  test('counts the strips and gaps at the size the font setting gives them', () => {
    const { chat } = fitPanes({
      windowWidth: 1600,
      rem: 18,
      wanted: everything,
      held: null,
    });
    expect(chat).toBe(630);
  });
});

test('hasRoomForAll says whether every wanted pane fits beside the chat', () => {
  const exact = hasRoomForAll(1321, REM, everything);
  expect(exact).toBe(true);
  const short = hasRoomForAll(1320, REM, everything);
  expect(short).toBe(false);
});
