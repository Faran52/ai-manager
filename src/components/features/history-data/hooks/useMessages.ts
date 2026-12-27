import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useState,
} from 'react';

import { appConfig } from '@config/appConfig';

import { fetchMessages } from '@lib/apis/apiClient';
import { toErrorMessage } from '@utils/errorUtils';

import { subscribeToSessionChanges } from '../utils/changeStreamUtils';

import type { AgentId } from '@config/agents';
import type { HistoryEntry } from '@services/history/historyService';
import type { SessionPage } from '@services/session/sessionService';

type FeedPhase = 'loading' | 'refreshing' | 'ready' | 'error';

interface Feed {
  phase: FeedPhase;
  readonly filePath: string | null;
  readonly agent: AgentId;
  readonly includeSidechain: boolean;
  offset: number;
  entries: readonly HistoryEntry[];
  total: number;
  messageCount: number;
  hasMore: boolean;
  seeking: boolean;
  error?: string | undefined;
}

export interface MessageFeed {
  readonly phase: FeedPhase;
  readonly entries: readonly HistoryEntry[];
  readonly messageCount: number;
  readonly total: number;
  readonly hasMore: boolean;
  readonly error: string | undefined;
  readonly syncing: boolean;
  // True while it is paging toward the end of the session.
  readonly seeking: boolean;
  readonly loadMore: () => void;
  readonly seekEnd: () => void;
}

const freshFeed = (filePath: string | null, agent: AgentId, includeSidechain: boolean): Feed => {
  const feed: Feed = {
    phase: filePath == null ? 'ready' : 'loading',
    filePath,
    agent,
    includeSidechain,
    offset: 0,
    entries: [],
    total: 0,
    messageCount: 0,
    hasMore: false,
    seeking: false,
  };
  return feed;
};

const mergePage = (current: Feed, page: SessionPage): Feed => {
  const entries = current.offset === 0 ? page.entries : [...current.entries, ...page.entries];
  const seeking = current.seeking && page.hasMore;

  const feed: Feed = {
    ...current,
    phase: seeking ? 'loading' : 'ready',
    seeking,
    entries,
    total: page.total,
    messageCount: page.messageCount,
    hasMore: page.hasMore,
    offset: page.nextOffset,
  };
  return feed;
};

const failFeed = (current: Feed, message: string): Feed => {
  const feed: Feed = {
    ...current,
    phase: 'error',
    error: message,
    total: 0,
    messageCount: 0,
    hasMore: false,
    offset: 0,
    entries: [],
  };
  return feed;
};

const refreshFeed = async (feed: Feed, setState: Dispatch<SetStateAction<Feed>>): Promise<void> => {
  try {
    const page = await fetchMessages({
      filePath:
        // v8 ignore next -- unreachable by construction
        feed.filePath ?? '',
      agent: feed.agent,
      offset: 0,
      limit: Math.max(
        feed.offset + (feed.hasMore ? 0 : appConfig.pageSize),
        appConfig.pageSize,
      ),
      includeSidechain: feed.includeSidechain,
    });

    setState((current) => {
      const value = {
        ...current,
        phase: 'ready',
        entries: page.entries,
        total: page.total,
        messageCount: page.messageCount,
        hasMore: page.hasMore,
        offset: page.nextOffset,
      } as const;
      return value;
    });
  }
  catch {
    setState((current) => {
      const value = {
        ...current,
        phase: 'ready',
      } as const;
      return value;
    });
  }
};

const runLoad = async (feed: Feed, setState: Dispatch<SetStateAction<Feed>>): Promise<void> => {
  try {
    const page = await fetchMessages({
      filePath:
        // v8 ignore next -- unreachable by construction
        feed.filePath ?? '',
      agent: feed.agent,
      offset: feed.offset,
      limit: appConfig.pageSize,
      includeSidechain: feed.includeSidechain,
    });

    setState((current) => {
      return mergePage(current, page);
    });
  }
  catch (cause) {
    setState((current) => {
      const errorMessage = toErrorMessage(cause);
      return failFeed(current, errorMessage);
    });
  }
};

export const useMessages = (
  filePath: string | null,
  agent: AgentId,
  includeSidechain: boolean,
  sourceModifiedMs = 0,
): MessageFeed => {
  const [feed, setFeed] = useState<Feed>(() => {
    return freshFeed(filePath, agent, includeSidechain);
  });
  const [prevKey, setPrevKey] = useState(`${agent}::${String(filePath)}::${String(includeSidechain)}`);
  const [prevSourceModifiedMs, setPrevSourceModifiedMs] = useState(sourceModifiedMs);
  const key = `${agent}::${String(filePath)}::${String(includeSidechain)}`;

  if (key !== prevKey) {
    setPrevKey(key);
    setFeed(freshFeed(filePath, agent, includeSidechain));
  }

  if (sourceModifiedMs !== prevSourceModifiedMs) {
    setPrevSourceModifiedMs(sourceModifiedMs);

    setFeed((current) => {
      const next: Feed = current.filePath == null || current.phase === 'loading'
        ? current
        : {
            ...current,
            phase: 'refreshing',
          };
      return next;
    });
  }

  useEffect(() => {
    if (feed.phase !== 'loading' && feed.phase !== 'refreshing') {
      return undefined;
    }

    let active = true;

    const load = feed.phase === 'refreshing' ? refreshFeed : runLoad;

    void load(feed, (next) => {
      if (active) {
        setFeed(next);
      }
    });

    return () => {
      active = false;
    };
  }, [feed]);

  // Appends from where the feed got to. Replacing the transcript would hand every
  // row a new object, remeasure the list and slide it under the reader.
  useEffect(() => {
    if (filePath == null) {
      return undefined;
    }

    return subscribeToSessionChanges(filePath, () => {
      setFeed((current) => {
        const next: Feed = current.phase === 'loading'
          ? current
          : {
              ...current,
              phase: 'loading',
            };
        return next;
      });
    });
  }, [filePath]);

  // The end of the session, not the end of what happens to be loaded.
  const seekEnd = useCallback((): void => {
    setFeed((current) => {
      const next: Feed = current.hasMore && current.phase === 'ready'
        ? {
            ...current,
            phase: 'loading',
            seeking: true,
          }
        : current;
      return next;
    });
  }, []);

  const loadMore = useCallback((): void => {
    setFeed((current) => {
      const next: Feed = current.hasMore && current.phase === 'ready'
        ? {
            ...current,
            phase: 'loading',
          }
        : current;
      return next;
    });
  }, []);

  const messageFeed: MessageFeed = {
    phase: (feed.phase === 'loading' && feed.entries.length > 0) || feed.phase === 'refreshing'
      ? 'ready'
      : feed.phase,
    entries: feed.entries,
    messageCount: feed.messageCount,
    total: feed.total,
    hasMore: feed.hasMore,
    error: feed.error,
    syncing: feed.phase === 'refreshing',
    seeking: feed.seeking,
    loadMore,
    seekEnd,
  };
  return messageFeed;
};
