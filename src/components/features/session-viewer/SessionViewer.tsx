import {
  type FC,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  CircleAlert,
  FileText,
  MessageSquare,
} from 'lucide-react';

import {
  type AgentId,
  agentOption,
} from '@config/agents';
import {
  messageFiltersStorageKey,
} from '@config/storageKeys';

import {
  Button,
  EmptyState,
  Loader,
  ScrollToEnd,
  useMinLoad,
  useSmoothScroll,
} from '@ui/index';

import { type AsyncStatus, useMessages } from '../history-data';

import { useCompanionPanel } from './hooks/useCompanionPanel';
import { useLoadAhead } from './hooks/useLoadAhead';
import { MessageTimeline, type TimelineNavigation } from './MessageTimeline';
import { CompanionPane, SessionHeader } from './partials';
import {
  countVisibleEntries,
  decodeMessageFilters,
  encodeMessageFilters,
} from './utils/messageFilterUtils';

import type { EditedFile, FileEdit } from '@services/edits/editsService';
import type { HistoryEntry } from '@services/history/historyService';

export interface SessionViewerProps {
  readonly filePath: string | null;
  readonly agent?: AgentId | undefined;
  readonly profile?: string | undefined;
  readonly sessionTitle: string | undefined;
  // Named beside the project, since it says which line of work this session is on.
  readonly gitBranch?: string | undefined;
  readonly highlightTimestamp: string | undefined;
  readonly sourceModifiedMs?: number | undefined;
  // The edits this session made, shown beside it rather than in place of it.
  readonly editedFiles?: readonly EditedFile[] | undefined;
  readonly editsStatus?: AsyncStatus | undefined;
  readonly editsError?: string | undefined;
  readonly projectPath?: string | undefined;
  readonly nowMs?: number | undefined;
  readonly onOpenEdit?: ((edit: FileEdit) => void)
    | undefined;
  // Hands the loaded transcript up so the command bar can export it.
  readonly onEntriesLoaded?: ((entries: readonly HistoryEntry[]) => void)
    | undefined;
}

// The model the assistant last answered on, for the meta line. The transcript
// itself still marks a mid-session model switch turn by turn.
const modelOf = (entries: readonly HistoryEntry[]): string | undefined => {
  return entries
    .reduce<string | undefined>((found, entry) => {
      return entry.kind === 'assistant' && entry.model != null ? entry.model : found;
    }, undefined);
};

const NO_EDITS: NonNullable<SessionViewerProps['editedFiles']> = [];

export const SessionViewer: FC<SessionViewerProps> = ({
  filePath,
  agent = 'claude',
  profile,
  sessionTitle,
  gitBranch,
  highlightTimestamp,
  sourceModifiedMs = 0,
  editedFiles = NO_EDITS,
  editsStatus = 'ready',
  editsError,
  projectPath,
  nowMs = 0,
  onOpenEdit,
  onEntriesLoaded,
}) => {
  const { t } = useTranslation('session');
  const [includeSidechain, setIncludeSidechain] = useState(false);
  const [filters, setFilters] = useState(() => {
    const stored = localStorage.getItem(messageFiltersStorageKey);
    return decodeMessageFilters(stored);
  });
  const companion = useCompanionPanel();
  const [navigation, setNavigation] = useState<TimelineNavigation | null>(null);
  const supportsSidechains = agentOption(agent).supportsSidechains === true;
  const feed = useMessages(
    filePath,
    agent,
    supportsSidechains && includeSidechain,
    sourceModifiedMs,
  );
  const waiting = useMinLoad(feed.phase === 'loading' && feed.entries.length === 0);
  // A callback ref, not useRef: a ref object is still null when the child mounts,
  // so nothing would re-render to hand the virtualizer its scroll element.
  const [scrollElement, setScrollElement] = useState<HTMLDivElement | null>(null);
  // The foot of the loaded rows, watched so the next page arrives before it does.
  const [endMarker, setEndMarker] = useState<HTMLDivElement | null>(null);

  const toggleSidechain = (): void => {
    setIncludeSidechain((included) => {
      return !included;
    });
  };

  useSmoothScroll(scrollElement);

  useLoadAhead(endMarker, scrollElement, feed.hasMore ? feed.loadMore : undefined);

  // The command bar's export menu reads the entries this viewer loaded.
  useEffect(() => {
    onEntriesLoaded?.(feed.entries);
  }, [feed.entries, onEntriesLoaded]);

  useEffect(() => {
    localStorage.setItem(messageFiltersStorageKey, encodeMessageFilters(filters));
  }, [filters]);

  if (filePath == null) {
    return (
      <div className="flex flex-1 items-center justify-center" data-viewer-empty>
        <EmptyState
          icon={<FileText />}
          title={t('noSessionSelected')}
          hint={t('pickSession')}
        />
      </div>
    );
  }

  const baseLabel = sessionTitle ?? filePath
    .split('/')
    .at(-1);
  const title = baseLabel != null && baseLabel.length > 0 ? baseLabel : t('session', { ns: 'common' });

  let body: ReactNode;

  if (waiting) {
    body = (
      <div className="flex justify-center py-16" data-viewer-loading>
        <Loader icon={<MessageSquare />} label={t('loadingSessions')} />
      </div>
    );
  }
  else if (feed.phase === 'error') {
    // v8 ignore next -- unreachable by construction
    const failedTitle = feed.error ?? t('failedToLoad', { ns: 'common' });

    body = (
      <EmptyState
        icon={<CircleAlert />}
        title={failedTitle}
        tone="error"
      />
    );
  }
  else {
    const remaining = feed.total - feed.entries.length;

    body = (
      <>
        <MessageTimeline
          entries={feed.entries}
          agent={agent}
          profile={profile}
          filters={filters}
          scrollElement={scrollElement}
          highlightTimestamp={highlightTimestamp}
          navigation={navigation}
        />
        {feed.hasMore && (
          <div
            className="flex justify-center pt-4 pb-2"
            data-load-more
            ref={setEndMarker}
          >
            <Button variant="subtle" onClick={feed.loadMore}>
              {t('loadMore', { count: remaining })}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <section
      className="
        flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background
      "
      data-session-viewer
    >
      <SessionHeader
        title={title}
        agent={agent}
        profile={profile}
        model={modelOf(feed.entries)}
        gitBranch={gitBranch}
        messageCount={feed.messageCount}
        loadedCount={feed.entries.length}
        visibleCount={countVisibleEntries(feed.entries, filters)}
        syncing={feed.syncing}
        filters={filters}
        panel={companion.panel}
        includeSidechain={includeSidechain}
        onFiltersChange={setFilters}
        onTogglePanel={companion.toggle}
        onToggleSidechain={supportsSidechains ? toggleSidechain : undefined}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 min-w-0 flex-1">
          <div
            ref={setScrollElement}
            className="
              min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4.5
              pt-1.5
            "
          >
            <div className="mx-auto max-w-5xl">
              {body}
            </div>
          </div>
          <ScrollToEnd
            scrollElement={scrollElement}
            hasMore={feed.hasMore}
            loading={feed.seeking}
            onLoadRest={feed.seekEnd}
          />
        </div>
        <CompanionPane
          panel={companion.panel}
          width={companion.width}
          agent={agent}
          profile={profile}
          entries={feed.entries}
          filters={filters}
          editedFiles={editedFiles}
          editsStatus={editsStatus}
          editsError={editsError}
          projectPath={projectPath}
          nowMs={nowMs}
          onOpenEdit={onOpenEdit}
          onNavigate={(index) => {
            setNavigation({ index });
          }}
          onResize={companion.resize}
          onClose={companion.close}
        />
      </div>
    </section>
  );
};
