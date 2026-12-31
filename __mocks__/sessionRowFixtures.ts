import type { SessionSelection } from '@features/sidebar/hooks/useSessionSelection';
import type { SessionRowContext } from '@features/sidebar/partials/SessionListRow';
import type { SessionRow } from '@features/sidebar/utils/sessionThreadUtils';
import type { SessionSummary } from '@services/history/historyService';

// Shared by the row, thread group and list tests: one session, one row, one silent context.
export const fixtureSession = (id: string, overrides: Partial<SessionSummary> = {}): SessionSummary => {
  const sessionSummary: SessionSummary = {
    agent: 'claude',
    actualSessionId: id,
    id,
    filePath: `/r/${id}.jsonl`,
    projectId: 'p',
    title: `Session ${id}`,
    messageCount: 3,
    firstTimestampMs: 0,
    lastTimestampMs: Date.UTC(2026, 0, 2),
    modifiedMs: 0,
    sizeBytes: 8,
    ...overrides,
  };
  return sessionSummary;
};

export const fixtureRow = (id: string, overrides: Partial<SessionRow> = {}): SessionRow => {
  const session = overrides.session ?? fixtureSession(id);
  const sessionRow: SessionRow = {
    session,
    sessions: [session],
    threadKey: `thread-${id}`,
    partCount: 1,
    messageCount: 3,
    continuation: false,
    ...overrides,
  };
  return sessionRow;
};

const noop = (): void => {
  return undefined;
};

export const fixtureSelection = (overrides: Partial<SessionSelection> = {}): SessionSelection => {
  const selection: SessionSelection = {
    active: false,
    selectedSessions: [],
    visibleSessions: [],
    stateOf: () => {
      return false;
    },
    enter: noop,
    exit: noop,
    toggle: noop,
    extendTo: noop,
    ...overrides,
  };
  return selection;
};

export const fixtureContext = (overrides: Partial<SessionRowContext> = {}): SessionRowContext => {
  const sessionRowContext: SessionRowContext = {
    selectedFilePath: null,
    selection: fixtureSelection(),
    expandedThreads: [],
    projectNames: null,
    nowMs: Date.UTC(2026, 0, 3),
    onToggleThread: noop,
    onSelect: noop,
    onExtendSelection: noop,
    onOpenMenu: noop,
    onDelete: noop,
    ...overrides,
  };
  return sessionRowContext;
};
