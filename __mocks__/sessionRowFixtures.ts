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
  const sessionRow: SessionRow = {
    session: fixtureSession(id),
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

export const fixtureContext = (overrides: Partial<SessionRowContext> = {}): SessionRowContext => {
  const sessionRowContext: SessionRowContext = {
    selectedFilePath: null,
    selecting: false,
    selectedPaths: [],
    expandedThreads: [],
    projectNames: null,
    nowMs: Date.UTC(2026, 0, 3),
    onToggleThread: noop,
    onSelect: noop,
    onToggleSelection: noop,
    onOpenMenu: noop,
    ...overrides,
  };
  return sessionRowContext;
};
