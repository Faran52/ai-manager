import {
  type FC,
  type ReactNode,
  useEffect,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import {
  Button,
  EmptyState,
  Loader,
} from '@burni-ui/react';
import * as stylex from '@stylexjs/stylex';

import {
  type AgentId,
  agentOption,
} from '@config/agents';
import {
  messageFiltersStorageKey,
} from '@config/storageKeys';
import { colors } from '@styles/tokens.stylex';

import {
  AlertIcon,
  BubbleIcon,
  DocumentIcon,
  ScrollToEnd,
  useMinLoad,
  useSmoothScroll,
} from '@ui/index';

import { type AsyncStatus, useMessages } from '../history-data';

import { useDetailsShortcut } from './hooks/useDetailsShortcut';
import { useLoadAhead } from './hooks/useLoadAhead';
import { MessageTimeline, type TimelineNavigation } from './MessageTimeline';
import {
  ChatMenu,
  DetailsPane,
  SessionHeader,
} from './partials';
import {
  countVisibleEntries,
  decodeMessageFilters,
  encodeMessageFilters,
} from './utils/messageFilterUtils';

import type { EditedFile, FileEdit } from '@services/edits/editsService';
import type { HistoryEntry, SessionSummary } from '@services/history/historyService';
import type { PaneLayout } from '../pane-layout';

export interface SessionViewerProps {
  readonly layout: PaneLayout;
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
  // The chat as its list knows it, for the menu of what can be done to it.
  readonly session?: SessionSummary | null | undefined;
  // Names the project in an exported file.
  readonly projectName?: string | undefined;
  readonly onRename: (session: SessionSummary) => void;
  readonly onDelete: (session: SessionSummary) => void;
}

// The model the assistant last answered on, for the meta line. The transcript
// itself still marks a mid-session model switch turn by turn.
const modelOf = (entries: readonly HistoryEntry[]): string | undefined => {
  return entries
    .reduce<string | undefined>((found, entry) => {
      return entry.kind === 'assistant' && entry.model != null ? entry.model : found;
    }, undefined);
};

const styles = stylex.create({
  viewer: {
    display: 'flex',
    flexDirection: 'column',
    flexGrow: 1,
    flexBasis: '0%',
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  nothing: {
    display: 'flex',
    flexGrow: 1,
    flexBasis: '0%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  columns: {
    display: 'flex',
    flexGrow: 1,
    flexBasis: '0%',
    minHeight: 0,
    overflow: 'hidden',
  },
  chat: {
    position: 'relative',
    display: 'flex',
    flexGrow: 1,
    flexBasis: '0%',
    minWidth: 0,
    minHeight: 0,
  },
  // Held while the panes beside it are still on their way out.
  atLeast: (minWidth: string) => ({
    minWidth,
  }),
  scroller: {
    flexGrow: 1,
    flexBasis: '0%',
    minWidth: 0,
    minHeight: 0,
    paddingTop: '0.375rem',
    paddingInline: '1.125rem',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  measure: {
    maxWidth: '44rem',
    marginInline: 'auto',
  },
  waiting: {
    display: 'flex',
    justifyContent: 'center',
    paddingBlock: '4rem',
  },
  more: {
    display: 'flex',
    justifyContent: 'center',
    paddingTop: '1rem',
    paddingBottom: '0.5rem',
  },
});

const NO_EDITS: NonNullable<SessionViewerProps['editedFiles']> = [];

export const SessionViewer: FC<SessionViewerProps> = ({
  layout,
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
  session = null,
  projectName = '',
  onRename,
  onDelete,
}) => {
  const { t } = useTranslation('session');
  const [includeSidechain, setIncludeSidechain] = useState(false);
  const [filters, setFilters] = useState(() => {
    const stored = localStorage.getItem(messageFiltersStorageKey);
    return decodeMessageFilters(stored);
  });
  const { details, chatMinWidth } = layout;
  const toggleDetails = details.open ? details.onClose : details.onOpen;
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

  useDetailsShortcut(filePath == null ? undefined : toggleDetails);

  useSmoothScroll(scrollElement);

  useLoadAhead(endMarker, scrollElement, feed.hasMore ? feed.loadMore : undefined);

  useEffect(() => {
    localStorage.setItem(messageFiltersStorageKey, encodeMessageFilters(filters));
  }, [filters]);

  if (filePath == null) {
    return (
      <div {...stylex.props(styles.nothing)} data-viewer-empty>
        <EmptyState
          icon={<DocumentIcon />}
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

  const chat = {
    agent,
    filePath,
    includeSidechain: supportsSidechains && includeSidechain,
  };

  const atLeast = styles.atLeast(`${String(chatMinWidth)}px`);

  let body: ReactNode;

  if (waiting) {
    body = (
      <div {...stylex.props(styles.waiting)} data-viewer-loading>
        <Loader icon={<BubbleIcon />} label={t('loadingSessions')} />
      </div>
    );
  }
  else if (feed.error != null) {
    body = (
      <EmptyState
        icon={<AlertIcon />}
        title={feed.error}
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
            {...stylex.props(styles.more)}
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
      {...stylex.props(styles.viewer, atLeast)}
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
        detailsOpen={details.open}
        menu={(
          <ChatMenu
            chat={chat}
            project={projectName}
            title={title}
            session={session}
            onRename={onRename}
            onDelete={onDelete}
          />
        )}
        onFiltersChange={setFilters}
        onToggleDetails={toggleDetails}
      />

      <div {...stylex.props(styles.columns)}>
        <div {...stylex.props(styles.chat, atLeast)}>
          <div
            ref={setScrollElement}
            {...stylex.props(styles.scroller)}
          >
            <div {...stylex.props(styles.measure)}>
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
        <DetailsPane
          pane={details}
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
          includeSidechain={includeSidechain}
          onToggleSidechain={supportsSidechains ? toggleSidechain : undefined}
        />
      </div>
    </section>
  );
};
